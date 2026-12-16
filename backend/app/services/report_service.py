import csv
import io
import json
from datetime import datetime, timezone
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from app.models.entities import PredictionHistory

def generate_predictions_csv(records: list[PredictionHistory]) -> str:
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "ID", "Title", "Predicted Category", "Confidence", "Score Type",
        "Sentiment", "Sentiment Polarity", "Word Count", "Top Keywords", "Model", "Timestamp"
    ])
    for r in records:
        kws = ", ".join(k["keyword"] for k in json.loads(r.top_keywords_json))
        writer.writerow([
            r.id,
            r.title,
            r.predicted_category,
            f"{r.confidence:.4f}" if r.confidence is not None else "N/A",
            r.score_type,
            r.sentiment,
            f"{r.sentiment_polarity:.4f}",
            r.word_count,
            kws,
            r.model_name,
            r.created_at.isoformat() if r.created_at else "",
        ])
    return output.getvalue()

def generate_analytical_pdf(records: list[PredictionHistory], user_name: str, model_meta: dict) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=letter, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph("News Network Classification - Analytical Report", styles["Title"]))
    elements.append(Paragraph(
        f"Generated for: {user_name} | Date: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')}",
        styles["Normal"],
    ))
    elements.append(Spacer(1, 14))

    total = len(records)
    cat_counts: dict[str, int] = {}
    sent_counts: dict[str, int] = {"Positive": 0, "Neutral": 0, "Negative": 0}
    for r in records:
        cat_counts[r.predicted_category] = cat_counts.get(r.predicted_category, 0) + 1
        sent_counts[r.sentiment] = sent_counts.get(r.sentiment, 0) + 1

    best_model = model_meta.get("best_model_name", "Trained Classifier")
    best_metrics = model_meta.get("best_model_metrics", {})
    elements.append(Paragraph("Executive Summary & Active Model", styles["Heading2"]))
    summary_data = [
        ["Metric", "Value"],
        ["Total Analyzed Articles", str(total)],
        ["Active ML Model", best_model],
        ["Test Accuracy / Weighted F1", f"{best_metrics.get('accuracy', 'N/A')} / {best_metrics.get('f1_weighted', 'N/A')}"],
        ["Top Category", max(cat_counts, key=cat_counts.get) if cat_counts else "N/A"],
        ["Sentiment Split (Pos / Neu / Neg)", f"{sent_counts['Positive']} / {sent_counts['Neutral']} / {sent_counts['Negative']}"],
    ]
    t_sum = Table(summary_data, colWidths=[220, 280])
    t_sum.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#043873")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    elements.append(t_sum)
    elements.append(Spacer(1, 16))

    if records:
        elements.append(Paragraph("Recent Classified Articles (Up to 30)", styles["Heading2"]))
        rows = [["ID", "Title", "Category", "Confidence", "Sentiment", "Words"]]
        for r in records[:30]:
            conf_str = f"{r.confidence * 100:.1f}%" if r.confidence is not None else "N/A"
            rows.append([
                str(r.id),
                (r.title[:48] + "...") if len(r.title) > 51 else r.title,
                r.predicted_category,
                conf_str,
                r.sentiment,
                str(r.word_count),
            ])
        t_rec = Table(rows, colWidths=[30, 210, 90, 65, 65, 45])
        t_rec.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#043873")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F4F8FD")]),
            ("GRID", (0, 0), (-1, -1), 0.4, colors.lightgrey),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
        ]))
        elements.append(t_rec)

    doc.build(elements)
    return buffer.getvalue()
