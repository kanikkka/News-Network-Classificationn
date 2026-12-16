"""
End-to-End Machine Learning Training Pipeline for News Network Classification.
Steps:
1. Dataset loading (tab-separated news.csv)
2. Dataset validation
3. Missing-value handling
4. Duplicate detection
5. Combine title and content
6. Text preprocessing (lowercase, remove URLs, digits, punctuation, whitespace)
7. TF-IDF vectorization
8. Train-test split (80:20 stratified)
9. Train & compare:
   - Multinomial Naive Bayes
   - Logistic Regression
   - Linear Support Vector Classifier (wrapped with CalibratedClassifierCV for calibrated probabilities)
10. Evaluation (Accuracy, Precision, Recall, F1, Classification Report, Confusion Matrix)
11. Select best-performing model using actual validation/test F1 & Accuracy
12. Save trained model, vectorizer, and metadata artifacts via Joblib & JSON
"""
import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict

import joblib
import numpy as np
import pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import train_test_split
from sklearn.naive_bayes import MultinomialNB
from sklearn.svm import LinearSVC

# Allow running both as module and standalone script
CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from preprocessing import preprocess_article
from evaluate import evaluate_predictions

REQUIRED_COLUMNS = {"title", "content", "category"}


def load_and_validate_dataset(dataset_path: Path) -> tuple[pd.DataFrame, Dict[str, Any]]:
    if not dataset_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {dataset_path}. "
            "Place a tab-separated news.csv file with columns: title, content, category."
        )

    # Read tab-separated dataset cleanly
    df = pd.read_csv(dataset_path, sep="\t", engine="python", dtype=str)
    df.columns = [c.strip().lower() for c in df.columns]

    missing_cols = REQUIRED_COLUMNS - set(df.columns)
    if missing_cols:
        raise ValueError(f"Dataset missing required columns: {sorted(missing_cols)}")

    initial_rows = len(df)

    # Missing-value handling
    df["title"] = df["title"].fillna("").astype(str).str.strip()
    df["content"] = df["content"].fillna("").astype(str).str.strip()
    df["category"] = df["category"].fillna("").astype(str).str.strip()

    # Drop rows with missing category or both title and content empty
    valid_mask = (df["category"] != "") & ((df["title"] != "") | (df["content"] != ""))
    missing_dropped = int((~valid_mask).sum())
    df = df[valid_mask].copy()

    # Duplicate detection based on normalized title + content
    df["_dedup_key"] = (df["title"].str.lower() + "||" + df["content"].str.lower())
    duplicates_removed = int(df.duplicated(subset=["_dedup_key"]).sum())
    df = df.drop_duplicates(subset=["_dedup_key"]).drop(columns=["_dedup_key"]).reset_index(drop=True)

    if len(df) < 10:
        raise ValueError(f"Insufficient valid rows ({len(df)}) after cleaning to train models.")

    stats = {
        "dataset_path": str(dataset_path),
        "initial_rows": initial_rows,
        "missing_rows_dropped": missing_dropped,
        "duplicate_rows_removed": duplicates_removed,
        "clean_rows": len(df),
        "categories": sorted(df["category"].unique().tolist()),
        "category_counts": df["category"].value_counts().to_dict(),
    }
    return df, stats


def extract_top_category_keywords(
    vectorizer: TfidfVectorizer, X_tfidf, y: pd.Series, labels: list[str], top_n: int = 12
) -> Dict[str, list[Dict[str, Any]]]:
    feature_names = np.array(vectorizer.get_feature_names_out())
    category_keywords: Dict[str, list[Dict[str, Any]]] = {}
    for label in labels:
        mask = (y == label).values
        if mask.sum() == 0:
            category_keywords[label] = []
            continue
        mean_tfidf = np.asarray(X_tfidf[mask].mean(axis=0)).ravel()
        top_indices = mean_tfidf.argsort()[::-1][:top_n]
        category_keywords[label] = [
            {"keyword": str(feature_names[idx]), "score": round(float(mean_tfidf[idx]), 4)}
            for idx in top_indices
            if mean_tfidf[idx] > 0
        ]
    return category_keywords


def run_training(dataset_path: Path, artifacts_dir: Path, processed_dir: Path) -> Dict[str, Any]:
    artifacts_dir.mkdir(parents=True, exist_ok=True)
    processed_dir.mkdir(parents=True, exist_ok=True)

    df, dataset_stats = load_and_validate_dataset(dataset_path)

    # Combine title + content and run text cleaning pipeline
    df["cleaned_text"] = [
        preprocess_article(t, c) for t, c in zip(df["title"], df["content"])
    ]
    df = df[df["cleaned_text"].str.len() > 0].reset_index(drop=True)
    dataset_stats["clean_rows_post_nlp"] = len(df)

    # Save cleaned dataset snapshot
    cleaned_csv_path = processed_dir / "news_cleaned.csv"
    df.to_csv(cleaned_csv_path, index=False)

    labels = sorted(df["category"].unique().tolist())

    # 80:20 Stratified Train-Test Split
    X_train_text, X_test_text, y_train, y_test = train_test_split(
        df["cleaned_text"],
        df["category"],
        test_size=0.20,
        random_state=42,
        stratify=df["category"],
    )

    # TF-IDF Vectorization (fit strictly on training data to avoid data leakage)
    vectorizer = TfidfVectorizer(
        ngram_range=(1, 2),
        max_features=10000,
        sublinear_tf=True,
        min_df=1,
    )
    X_train = vectorizer.fit_transform(X_train_text)
    X_test = vectorizer.transform(X_test_text)

    # Determine safe CV folds for CalibratedClassifierCV based on smallest class count in train set
    min_class_samples = int(y_train.value_counts().min())
    cv_folds = max(2, min(3, min_class_samples))

    # Candidate Algorithms
    base_svc = LinearSVC(C=1.0, random_state=42, dual="auto")
    calibrated_svc = CalibratedClassifierCV(estimator=base_svc, cv=cv_folds, method="sigmoid")

    models = {
        "Multinomial Naive Bayes": MultinomialNB(alpha=0.5),
        "Logistic Regression": LogisticRegression(max_iter=1000, C=2.0, random_state=42),
        "Linear Support Vector Classifier (Calibrated)": calibrated_svc,
    }

    comparison_results: Dict[str, Dict[str, Any]] = {}
    trained_models: Dict[str, Any] = {}

    for model_name, clf in models.items():
        clf.fit(X_train, y_train)
        y_pred = clf.predict(X_test)
        metrics = evaluate_predictions(y_test.values, y_pred, labels=labels)
        comparison_results[model_name] = metrics
        trained_models[model_name] = clf

    # Select best model based on weighted F1-score, tie-breaking by accuracy
    best_model_name = max(
        comparison_results.keys(),
        key=lambda m: (comparison_results[m]["f1_weighted"], comparison_results[m]["accuracy"]),
    )
    best_model = trained_models[best_model_name]

    # Compute top category keywords across full TF-IDF space for Category Explorer
    X_all = vectorizer.transform(df["cleaned_text"])
    category_keywords = extract_top_category_keywords(vectorizer, X_all, df["category"], labels, top_n=12)

    # Sample reference articles per category from dataset for Category Explorer
    sample_articles_by_category: Dict[str, list[Dict[str, str]]] = {}
    for label in labels:
        sub = df[df["category"] == label].head(5)
        sample_articles_by_category[label] = [
            {
                "title": row["title"],
                "content": row["content"],
                "category": row["category"],
            }
            for _, row in sub.iterrows()
        ]

    # Save artifacts via Joblib
    model_path = artifacts_dir / "best_model.joblib"
    vectorizer_path = artifacts_dir / "tfidf_vectorizer.joblib"
    metadata_path = artifacts_dir / "model_metadata.json"

    joblib.dump(best_model, model_path)
    joblib.dump(vectorizer, vectorizer_path)

    metadata = {
        "best_model_name": best_model_name,
        "confidence_calibrated": True,
        "confidence_method": (
            "Platt Sigmoid Calibration (CalibratedClassifierCV)"
            if "Linear Support Vector" in best_model_name
            else "Native Posterior Probability (predict_proba)"
        ),
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "train_samples": int(len(X_train_text)),
        "test_samples": int(len(X_test_text)),
        "vocabulary_size": int(len(vectorizer.vocabulary_)),
        "labels": labels,
        "dataset_stats": dataset_stats,
        "model_comparison": comparison_results,
        "best_model_metrics": comparison_results[best_model_name],
        "category_keywords": category_keywords,
        "sample_articles_by_category": sample_articles_by_category,
    }

    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, indent=2)

    return metadata


if __name__ == "__main__":
    project_root = Path(__file__).resolve().parent.parent
    parser = argparse.ArgumentParser(description="Train News Network Classification ML models.")
    parser.add_argument(
        "--dataset",
        type=Path,
        default=project_root / "data" / "raw" / "news.csv",
        help="Path to tab-separated news.csv dataset",
    )
    parser.add_argument(
        "--artifacts",
        type=Path,
        default=project_root / "ml" / "artifacts",
        help="Directory to save trained Joblib artifacts",
    )
    parser.add_argument(
        "--processed",
        type=Path,
        default=project_root / "data" / "processed",
        help="Directory to save cleaned dataset",
    )
    args = parser.parse_args()
    meta = run_training(args.dataset, args.artifacts, args.processed)
    print(f"Training complete. Best Model: {meta['best_model_name']}")
    for name, m in meta["model_comparison"].items():
        print(
            f"  - {name}: Accuracy={m['accuracy']:.4f}, "
            f"Precision={m['precision_weighted']:.4f}, "
            f"Recall={m['recall_weighted']:.4f}, "
            f"F1={m['f1_weighted']:.4f}"
        )
