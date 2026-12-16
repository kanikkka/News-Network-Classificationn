"""
Inference Engine for News Network Classification.
Loads saved Joblib model and TF-IDF vectorizer once and serves predictions,
calibrated probabilities / scores, top-5 TF-IDF keywords, and TextBlob sentiment.
"""
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

import joblib
import numpy as np
from textblob import TextBlob

CURRENT_DIR = Path(__file__).resolve().parent
if str(CURRENT_DIR) not in sys.path:
    sys.path.insert(0, str(CURRENT_DIR))

from preprocessing import combine_title_and_content, preprocess_article


class NewsClassifierService:
    def __init__(self, artifacts_dir: Path):
        self.artifacts_dir = artifacts_dir
        self.model = None
        self.vectorizer = None
        self.metadata: Dict[str, Any] = {}
        self.load_artifacts()

    def load_artifacts(self) -> None:
        model_path = self.artifacts_dir / "best_model.joblib"
        vectorizer_path = self.artifacts_dir / "tfidf_vectorizer.joblib"
        metadata_path = self.artifacts_dir / "model_metadata.json"

        if not model_path.exists() or not vectorizer_path.exists():
            raise FileNotFoundError(
                f"Trained model artifacts missing in {self.artifacts_dir}. Run ml/train.py first."
            )

        self.model = joblib.load(model_path)
        self.vectorizer = joblib.load(vectorizer_path)
        if metadata_path.exists():
            with open(metadata_path, "r", encoding="utf-8") as f:
                self.metadata = json.load(f)

    def _extract_top_keywords(self, tfidf_vector, top_n: int = 5) -> List[Dict[str, Any]]:
        feature_names = np.array(self.vectorizer.get_feature_names_out())
        row = tfidf_vector.toarray().ravel()
        nonzero_indices = np.where(row > 0)[0]
        if len(nonzero_indices) == 0:
            return []
        sorted_indices = nonzero_indices[np.argsort(row[nonzero_indices])[::-1]][:top_n]
        return [
            {"keyword": str(feature_names[idx]), "score": round(float(row[idx]), 4)}
            for idx in sorted_indices
        ]

    @staticmethod
    def _analyze_sentiment(raw_text: str) -> Dict[str, Any]:
        blob = TextBlob(raw_text)
        polarity = round(float(blob.sentiment.polarity), 4)
        subjectivity = round(float(blob.sentiment.subjectivity), 4)
        if polarity > 0.05:
            label = "Positive"
        elif polarity < -0.05:
            label = "Negative"
        else:
            label = "Neutral"
        return {
            "sentiment": label,
            "polarity": polarity,
            "subjectivity": subjectivity,
        }

    def predict(self, title: str, content: str) -> Dict[str, Any]:
        if self.model is None or self.vectorizer is None:
            raise RuntimeError("ML model artifacts are not loaded.")

        raw_combined = combine_title_and_content(title, content)
        if not raw_combined:
            raise ValueError("Title or content must contain non-empty text.")

        cleaned = preprocess_article(title, content)
        if not cleaned:
            raise ValueError("Input text contains no valid tokens after preprocessing.")

        tfidf_vec = self.vectorizer.transform([cleaned])
        predicted_category = str(self.model.predict(tfidf_vec)[0])

        classes = [str(c) for c in self.model.classes_]
        is_calibrated = hasattr(self.model, "predict_proba")

        if is_calibrated:
            probs = self.model.predict_proba(tfidf_vec)[0]
            category_scores = [
                {"category": cls, "score": round(float(prob), 4)}
                for cls, prob in sorted(zip(classes, probs), key=lambda x: x[1], reverse=True)
            ]
            confidence = round(float(np.max(probs)), 4)
            score_type = "calibrated_probability"
        elif hasattr(self.model, "decision_function"):
            # Fallback for uncalibrated LinearSVC: explicitly labeled decision margin scores
            raw_scores = self.model.decision_function(tfidf_vec)
            if raw_scores.ndim == 1:
                raw_scores = np.vstack([-raw_scores, raw_scores]).T
            scores_row = raw_scores[0]
            category_scores = [
                {"category": cls, "score": round(float(sc), 4)}
                for cls, sc in sorted(zip(classes, scores_row), key=lambda x: x[1], reverse=True)
            ]
            confidence = None
            score_type = "decision_function_score"
        else:
            category_scores = [{"category": predicted_category, "score": 1.0}]
            confidence = None
            score_type = "deterministic"

        top_keywords = self._extract_top_keywords(tfidf_vec, top_n=5)
        sentiment_info = self._analyze_sentiment(raw_combined)
        word_count = len(raw_combined.split())

        return {
            "title": (title or "").strip(),
            "content": (content or "").strip(),
            "predicted_category": predicted_category,
            "confidence": confidence,
            "confidence_calibrated": is_calibrated,
            "score_type": score_type,
            "category_scores": category_scores,
            "top_keywords": top_keywords,
            "sentiment": sentiment_info["sentiment"],
            "sentiment_polarity": sentiment_info["polarity"],
            "sentiment_subjectivity": sentiment_info["subjectivity"],
            "word_count": word_count,
            "model_name": self.metadata.get("best_model_name", type(self.model).__name__),
            "analyzed_at": datetime.now(timezone.utc).isoformat(),
        }
