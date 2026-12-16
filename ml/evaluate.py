"""
Evaluation utilities for News Network Classification models.
Computes Accuracy, Precision, Recall, F1-score, Classification Report, and Confusion Matrix.
"""
from typing import Any, Dict, List
import numpy as np
from sklearn.metrics import (
    accuracy_score,
    precision_recall_fscore_support,
    classification_report,
    confusion_matrix,
)


def evaluate_predictions(
    y_true: List[str] | np.ndarray,
    y_pred: List[str] | np.ndarray,
    labels: List[str],
) -> Dict[str, Any]:
    acc = float(accuracy_score(y_true, y_pred))
    prec_w, rec_w, f1_w, _ = precision_recall_fscore_support(
        y_true, y_pred, average="weighted", zero_division=0
    )
    prec_m, rec_m, f1_m, _ = precision_recall_fscore_support(
        y_true, y_pred, average="macro", zero_division=0
    )
    report_dict = classification_report(
        y_true, y_pred, labels=labels, output_dict=True, zero_division=0
    )
    cm = confusion_matrix(y_true, y_pred, labels=labels).tolist()

    return {
        "accuracy": round(acc, 4),
        "precision_weighted": round(float(prec_w), 4),
        "recall_weighted": round(float(rec_w), 4),
        "f1_weighted": round(float(f1_w), 4),
        "precision_macro": round(float(prec_m), 4),
        "recall_macro": round(float(rec_m), 4),
        "f1_macro": round(float(f1_m), 4),
        "classification_report": report_dict,
        "confusion_matrix": {
            "labels": labels,
            "matrix": cm,
        },
    }
