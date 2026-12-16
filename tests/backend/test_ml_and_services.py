import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "backend"))

from ml.preprocessing import clean_text, preprocess_article
from ml.predict import NewsClassifierService
from app.services.report_service import generate_predictions_csv, generate_analytical_pdf
from app.models.entities import PredictionHistory
from datetime import datetime, timezone

def test_text_preprocessing():
    raw = "Breaking News!! Check https://example.com/news/123 for 2026 AI updates   now."
    cleaned = clean_text(raw)
    assert "http" not in cleaned
    assert "2026" not in cleaned
    assert "!" not in cleaned
    assert cleaned == cleaned.lower()

def test_ml_inference_service():
    svc = NewsClassifierService(ROOT / "ml" / "artifacts")
    res = svc.predict(
        "Quantum Chip Breakthrough Reduces Qubit Errors",
        "Researchers unveiled a superconducting quantum processor architecture for cloud servers."
    )
    assert res["predicted_category"] in svc.metadata["labels"]
    assert res["confidence_calibrated"] is True
    assert 0.0 <= res["confidence"] <= 1.0
    assert len(res["top_keywords"]) > 0
    assert res["sentiment"] in {"Positive", "Neutral", "Negative"}
    assert res["word_count"] > 5

def test_report_generation():
    rec = PredictionHistory(
        id=1,
        user_id=1,
        title="Test Headline",
        content="Test article body content for report export.",
        predicted_category="Technology",
        confidence=0.875,
        score_type="calibrated_probability",
        category_scores_json=json.dumps([{"category": "Technology", "score": 0.875}]),
        top_keywords_json=json.dumps([{"keyword": "test", "score": 0.42}]),
        sentiment="Neutral",
        sentiment_polarity=0.0,
        word_count=8,
        model_name="Linear Support Vector Classifier (Calibrated)",
        source_type="single",
        created_at=datetime.now(timezone.utc),
    )
    csv_out = generate_predictions_csv([rec])
    assert "Test Headline" in csv_out
    assert "Technology" in csv_out

    pdf_out = generate_analytical_pdf([rec], "Test User", {"best_model_name": "Calibrated LinearSVC"})
    assert pdf_out.startswith(b"%PDF")
