import csv
import io
import json
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from jose import jwt
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import desc, or_
from sqlalchemy.orm import Session

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from ml.predict import NewsClassifierService
from app.core.config import settings
from app.core.security import create_access_token, get_current_user, hash_password, oauth2_scheme, verify_password
from app.database.session import Base, engine, get_db
from app.models.entities import Notification, PredictionHistory, RevokedToken, UploadedFile, User, UserPreference
from app.services.report_service import generate_analytical_pdf, generate_predictions_csv

Base.metadata.create_all(bind=engine)

app = FastAPI(title=settings.APP_NAME, version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

classifier_service: Optional[NewsClassifierService] = None

@app.on_event("startup")
def load_ml_model():
    global classifier_service
    classifier_service = NewsClassifierService(settings.ML_ARTIFACTS_DIR)

def get_classifier() -> NewsClassifierService:
    if classifier_service is None:
        raise HTTPException(status_code=503, detail="ML model service is not initialized.")
    return classifier_service

def create_notification(db: Session, user_id: int, title: str, message: str, level: str = "info"):
    pref = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
    if pref:
        if level == "analysis" and not pref.notify_on_analysis:
            return
        if level == "batch" and not pref.notify_on_batch:
            return
        if level == "report" and not pref.notify_on_report:
            return
    db.add(Notification(user_id=user_id, title=title, message=message, level=level))

class RegisterRequest(BaseModel):
    display_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=8, max_length=128)

class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1)

class ProfileUpdateRequest(BaseModel):
    display_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr

class PasswordChangeRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=8, max_length=128)

class SettingsUpdateRequest(BaseModel):
    theme: str = Field(..., pattern="^(light|dark)$")
    notify_on_analysis: bool
    notify_on_batch: bool
    notify_on_report: bool

class NewsPredictRequest(BaseModel):
    title: str = Field(default="", max_length=500)
    content: str = Field(..., min_length=10, max_length=50000)

@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "model_loaded": classifier_service is not None,
        "active_model": classifier_service.metadata.get("best_model_name") if classifier_service else None,
    }

@app.post("/api/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == payload.email.lower()).first()
    if existing:
        raise HTTPException(status_code=400, detail="An account with this email already exists.")
    user = User(
        display_name=payload.display_name.strip(),
        email=payload.email.lower().strip(),
        hashed_password=hash_password(payload.password),
    )
    db.add(user)
    db.flush()
    db.add(UserPreference(user_id=user.id, theme="light"))
    db.add(Notification(
        user_id=user.id,
        title="Welcome to News Network Classification",
        message="Your account has been created. Start analyzing news articles or upload a batch dataset.",
        level="account",
    ))
    db.commit()
    db.refresh(user)
    token, _ = create_access_token(user.id, user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "display_name": user.display_name, "email": user.email},
    }

@app.post("/api/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email.lower().strip()).first()
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    token, _ = create_access_token(user.id, user.email)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {"id": user.id, "display_name": user.display_name, "email": user.email},
    }

@app.post("/api/auth/logout")
def logout(token: str = Depends(oauth2_scheme), current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    jti = payload.get("jti")
    if jti and not db.query(RevokedToken).filter(RevokedToken.jti == jti).first():
        db.add(RevokedToken(jti=jti))
        db.commit()
    return {"message": "Logged out successfully."}

@app.get("/api/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total_preds = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id).count()
    return {
        "id": current_user.id,
        "display_name": current_user.display_name,
        "email": current_user.email,
        "created_at": current_user.created_at.isoformat(),
        "total_predictions": total_preds,
    }

@app.put("/api/profile")
def update_profile(payload: ProfileUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    new_email = payload.email.lower().strip()
    conflict = db.query(User).filter(User.email == new_email, User.id != current_user.id).first()
    if conflict:
        raise HTTPException(status_code=400, detail="Email is already in use by another account.")
    current_user.display_name = payload.display_name.strip()
    current_user.email = new_email
    db.add(Notification(user_id=current_user.id, title="Profile Updated", message="Your profile details were updated.", level="account"))
    db.commit()
    return {"id": current_user.id, "display_name": current_user.display_name, "email": current_user.email}

@app.put("/api/profile/password")
def change_password(payload: PasswordChangeRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    current_user.hashed_password = hash_password(payload.new_password)
    db.add(Notification(user_id=current_user.id, title="Password Changed", message="Your account password was updated securely.", level="account"))
    db.commit()
    return {"message": "Password updated successfully."}

@app.get("/api/settings")
def get_settings(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    if not pref:
        pref = UserPreference(user_id=current_user.id)
        db.add(pref)
        db.commit()
        db.refresh(pref)
    return {
        "theme": pref.theme,
        "notify_on_analysis": pref.notify_on_analysis,
        "notify_on_batch": pref.notify_on_batch,
        "notify_on_report": pref.notify_on_report,
        "app_version": "1.0.0",
        "active_model": classifier_service.metadata.get("best_model_name") if classifier_service else "Unavailable",
    }

@app.put("/api/settings")
def update_settings(payload: SettingsUpdateRequest, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pref = db.query(UserPreference).filter(UserPreference.user_id == current_user.id).first()
    if not pref:
        pref = UserPreference(user_id=current_user.id)
        db.add(pref)
    pref.theme = payload.theme
    pref.notify_on_analysis = payload.notify_on_analysis
    pref.notify_on_batch = payload.notify_on_batch
    pref.notify_on_report = payload.notify_on_report
    db.commit()
    return {"message": "Preferences saved.", "theme": pref.theme}

@app.post("/api/predict")
def predict_news(
    payload: NewsPredictRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    try:
        result = clf.predict(payload.title, payload.content)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    record = PredictionHistory(
        user_id=current_user.id,
        title=result["title"] or payload.content[:80],
        content=result["content"],
        predicted_category=result["predicted_category"],
        confidence=result["confidence"],
        score_type=result["score_type"],
        category_scores_json=json.dumps(result["category_scores"]),
        top_keywords_json=json.dumps(result["top_keywords"]),
        sentiment=result["sentiment"],
        sentiment_polarity=result["sentiment_polarity"],
        word_count=result["word_count"],
        model_name=result["model_name"],
        source_type="single",
    )
    db.add(record)
    create_notification(
        db,
        current_user.id,
        "News Article Classified",
        f"Classified as {result['predicted_category']} ({result['sentiment']} sentiment).",
        level="analysis",
    )
    db.commit()
    db.refresh(record)
    result["id"] = record.id
    return result

@app.post("/api/upload/batch")
async def upload_and_classify(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    filename = file.filename or "upload"
    ext = Path(filename).suffix.lower()
    if ext not in {".csv", ".txt"}:
        raise HTTPException(status_code=400, detail="Only .csv and .txt files are supported.")

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(raw_bytes) > settings.MAX_UPLOAD_SIZE_BYTES:
        raise HTTPException(status_code=413, detail="File exceeds maximum allowed size.")

    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded = raw_bytes.decode("latin-1")

    articles_to_process: list[tuple[str, str]] = []
    skipped_rows = 0

    if ext == ".txt":
        paragraphs = [p.strip() for p in decoded.split("\n\n") if p.strip()]
        if len(paragraphs) <= 1:
            articles_to_process.append((Path(filename).stem, decoded.strip()))
        else:
            for idx, para in enumerate(paragraphs, start=1):
                articles_to_process.append((f"{Path(filename).stem} - Section {idx}", para))
    else:
        sample = decoded[:2048]
        delimiter = "\t" if sample.count("\t") > sample.count(",") else ","
        reader = csv.DictReader(io.StringIO(decoded), delimiter=delimiter)
        if not reader.fieldnames:
            raise HTTPException(status_code=400, detail="CSV file has no header row.")
        norm_fields = {f.strip().lower(): f for f in reader.fieldnames}
        if "content" not in norm_fields and "title" not in norm_fields:
            raise HTTPException(status_code=400, detail="CSV must contain 'title' and/or 'content' columns.")

        for row in reader:
            t = (row.get(norm_fields.get("title", ""), "") or "").strip()
            c = (row.get(norm_fields.get("content", ""), "") or "").strip()
            if not t and not c:
                skipped_rows += 1
                continue
            articles_to_process.append((t or c[:80], c or t))

    if not articles_to_process:
        create_notification(db, current_user.id, "Batch Upload Failed", f"No valid rows found in {filename}.", level="batch")
        db.commit()
        raise HTTPException(status_code=400, detail="No valid non-empty articles found in uploaded file.")

    upload_rec = UploadedFile(
        user_id=current_user.id,
        filename=filename,
        file_type=ext.lstrip("."),
        total_rows=len(articles_to_process) + skipped_rows,
        processed_rows=0,
        skipped_rows=skipped_rows,
        status="processing",
    )
    db.add(upload_rec)
    db.flush()

    results = []
    category_summary = Counter()

    for title, content in articles_to_process:
        try:
            pred = clf.predict(title, content)
            hist = PredictionHistory(
                user_id=current_user.id,
                upload_id=upload_rec.id,
                title=pred["title"],
                content=pred["content"],
                predicted_category=pred["predicted_category"],
                confidence=pred["confidence"],
                score_type=pred["score_type"],
                category_scores_json=json.dumps(pred["category_scores"]),
                top_keywords_json=json.dumps(pred["top_keywords"]),
                sentiment=pred["sentiment"],
                sentiment_polarity=pred["sentiment_polarity"],
                word_count=pred["word_count"],
                model_name=pred["model_name"],
                source_type="batch",
            )
            db.add(hist)
            db.flush()
            pred["id"] = hist.id
            results.append(pred)
            category_summary[pred["predicted_category"]] += 1
        except ValueError:
            skipped_rows += 1

    upload_rec.processed_rows = len(results)
    upload_rec.skipped_rows = skipped_rows
    upload_rec.status = "completed"
    create_notification(
        db,
        current_user.id,
        "Batch File Processed",
        f"Classified {len(results)} articles from {filename} ({skipped_rows} skipped).",
        level="batch",
    )
    db.commit()

    return {
        "upload_id": upload_rec.id,
        "filename": filename,
        "processed_count": len(results),
        "skipped_count": skipped_rows,
        "category_breakdown": [{"category": k, "count": v} for k, v in category_summary.most_common()],
        "predictions": results,
    }

@app.get("/api/dashboard")
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    records = (
        db.query(PredictionHistory)
        .filter(PredictionHistory.user_id == current_user.id)
        .order_by(desc(PredictionHistory.created_at))
        .all()
    )
    total = len(records)
    cat_counts = Counter(r.predicted_category for r in records)
    sent_counts = Counter(r.sentiment for r in records)
    most_freq_cat = cat_counts.most_common(1)[0][0] if cat_counts else None

    recent = [
        {
            "id": r.id,
            "title": r.title,
            "predicted_category": r.predicted_category,
            "confidence": r.confidence,
            "sentiment": r.sentiment,
            "word_count": r.word_count,
            "created_at": r.created_at.isoformat(),
        }
        for r in records[:10]
    ]

    return {
        "total_articles_analyzed": total,
        "total_predictions": total,
        "most_frequent_category": most_freq_cat,
        "category_distribution": [{"category": k, "count": v} for k, v in cat_counts.most_common()],
        "sentiment_distribution": [
            {"sentiment": s, "count": sent_counts.get(s, 0)} for s in ["Positive", "Neutral", "Negative"]
        ],
        "model_performance": {
            "best_model_name": clf.metadata.get("best_model_name"),
            "metrics": clf.metadata.get("best_model_metrics", {}),
            "comparison": clf.metadata.get("model_comparison", {}),
        },
        "recent_activity": recent,
    }

@app.get("/api/analytics")
def get_analytics(
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    q = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id)
    if category and category != "All":
        q = q.filter(PredictionHistory.predicted_category == category)
    if date_from:
        q = q.filter(PredictionHistory.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        q = q.filter(PredictionHistory.created_at <= datetime.fromisoformat(date_to + "T23:59:59"))

    records = q.order_by(PredictionHistory.created_at.asc()).all()
    cat_counts = Counter(r.predicted_category for r in records)
    sent_counts = Counter(r.sentiment for r in records)
    date_counts = Counter(r.created_at.strftime("%Y-%m-%d") for r in records if r.created_at)

    kw_counter = Counter()
    for r in records:
        for item in json.loads(r.top_keywords_json):
            kw_counter[item["keyword"]] += 1

    return {
        "total_analyzed": len(records),
        "category_distribution": [{"category": k, "count": v} for k, v in cat_counts.most_common()],
        "sentiment_distribution": [{"sentiment": k, "count": v} for k, v in sent_counts.items()],
        "trends_over_time": [{"date": d, "count": c} for d, c in sorted(date_counts.items())],
        "common_keywords": [{"keyword": k, "count": v} for k, v in kw_counter.most_common(12)],
        "model_comparison": clf.metadata.get("model_comparison", {}),
        "best_model_name": clf.metadata.get("best_model_name"),
    }

@app.get("/api/search")
def search_news(
    q: str = "",
    category: Optional[str] = None,
    sentiment: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    sort_by: str = "newest",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id)
    if q.strip():
        like_term = f"%{q.strip()}%"
        query = query.filter(or_(PredictionHistory.title.ilike(like_term), PredictionHistory.content.ilike(like_term)))
    if category and category != "All":
        query = query.filter(PredictionHistory.predicted_category == category)
    if sentiment and sentiment != "All":
        query = query.filter(PredictionHistory.sentiment == sentiment)
    if date_from:
        query = query.filter(PredictionHistory.created_at >= datetime.fromisoformat(date_from))
    if date_to:
        query = query.filter(PredictionHistory.created_at <= datetime.fromisoformat(date_to + "T23:59:59"))

    if sort_by == "oldest":
        query = query.order_by(PredictionHistory.created_at.asc())
    elif sort_by == "confidence":
        query = query.order_by(desc(PredictionHistory.confidence))
    else:
        query = query.order_by(desc(PredictionHistory.created_at))

    items = query.limit(100).all()
    return {
        "count": len(items),
        "external_api_configured": bool(settings.EXTERNAL_NEWS_API_KEY),
        "results": [
            {
                "id": r.id,
                "title": r.title,
                "content": r.content,
                "predicted_category": r.predicted_category,
                "confidence": r.confidence,
                "sentiment": r.sentiment,
                "sentiment_polarity": r.sentiment_polarity,
                "top_keywords": json.loads(r.top_keywords_json),
                "word_count": r.word_count,
                "created_at": r.created_at.isoformat(),
            }
            for r in items
        ],
    }

@app.get("/api/categories")
def explore_categories(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    meta = clf.metadata
    labels = meta.get("labels", [])
    dataset_counts = meta.get("dataset_stats", {}).get("category_counts", {})
    cat_keywords = meta.get("category_keywords", {})
    sample_articles = meta.get("sample_articles_by_category", {})

    user_records = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id).all()
    user_counts = Counter(r.predicted_category for r in user_records)

    categories_payload = []
    for label in labels:
        categories_payload.append({
            "category": label,
            "dataset_article_count": dataset_counts.get(label, 0),
            "user_predicted_count": user_counts.get(label, 0),
            "top_keywords": cat_keywords.get(label, []),
            "sample_articles": sample_articles.get(label, []),
        })
    return {"categories": categories_payload}

@app.get("/api/history")
def get_history(
    q: str = "",
    category: Optional[str] = None,
    date_from: Optional[str] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(15, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(or_(PredictionHistory.title.ilike(like), PredictionHistory.content.ilike(like)))
    if category and category != "All":
        query = query.filter(PredictionHistory.predicted_category == category)
    if date_from:
        query = query.filter(PredictionHistory.created_at >= datetime.fromisoformat(date_from))

    total = query.count()
    rows = query.order_by(desc(PredictionHistory.created_at)).offset((page - 1) * page_size).limit(page_size).all()
    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [
            {
                "id": r.id,
                "title": r.title,
                "content": r.content,
                "predicted_category": r.predicted_category,
                "confidence": r.confidence,
                "score_type": r.score_type,
                "category_scores": json.loads(r.category_scores_json),
                "top_keywords": json.loads(r.top_keywords_json),
                "sentiment": r.sentiment,
                "sentiment_polarity": r.sentiment_polarity,
                "word_count": r.word_count,
                "model_name": r.model_name,
                "source_type": r.source_type,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ],
    }

@app.delete("/api/history/{record_id}")
def delete_history_item(record_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(PredictionHistory).filter(PredictionHistory.id == record_id, PredictionHistory.user_id == current_user.id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Prediction record not found.")
    db.delete(item)
    db.commit()
    return {"message": "Record deleted."}

@app.delete("/api/history")
def clear_all_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id).delete()
    db.commit()
    return {"message": "All prediction history cleared."}

@app.get("/api/reports/export")
def export_report(
    format: str = Query("csv", pattern="^(csv|pdf)$"),
    category: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    clf: NewsClassifierService = Depends(get_classifier),
):
    q = db.query(PredictionHistory).filter(PredictionHistory.user_id == current_user.id)
    if category and category != "All":
        q = q.filter(PredictionHistory.predicted_category == category)
    records = q.order_by(desc(PredictionHistory.created_at)).all()

    create_notification(db, current_user.id, "Report Generated", f"Downloaded {format.upper()} analytical report.", level="report")
    db.commit()

    if format == "csv":
        csv_text = generate_predictions_csv(records)
        return Response(
            content=csv_text,
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=news_classification_report.csv"},
        )
    pdf_bytes = generate_analytical_pdf(records, current_user.display_name, clf.metadata)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=news_classification_report.pdf"},
    )

@app.get("/api/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(desc(Notification.created_at))
        .limit(50)
        .all()
    )
    return {
        "unread_count": sum(1 for n in items if not n.is_read),
        "items": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "level": n.level,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ],
    }

@app.put("/api/notifications/read-all")
def mark_notifications_read(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read == False).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}
