# News Network Classification — Full-Stack AI/ML Web Application

## 1. Project Introduction
**News Network Classification** is an end-to-end Natural Language Processing (NLP) and Machine Learning web application that analyzes news headlines and article bodies to predict their topic category, extract top TF-IDF keywords, score sentiment polarity, process batch uploads, and generate downloadable CSV/PDF analytical reports.

## 2. Project Objectives
- Classify news articles automatically using a trained supervised NLP pipeline.
- Compare Multinomial Naive Bayes, Logistic Regression, and Calibrated Linear SVC using real evaluation metrics.
- Persist user accounts, prediction histories, preferences, and notifications in SQLAlchemy-backed SQLite/PostgreSQL.
- Deliver a responsive SaaS dashboard with Light and Dark modes.

## 3. Features
- **JWT Authentication:** Registration, login, bcrypt password hashing, and token revocation on logout.
- **Dashboard:** Live article counters, category & sentiment Recharts visualizations, model accuracy overview, and recent activity.
- **News Analyzer:** Real-time classification with calibrated probabilities, top-5 TF-IDF keywords, sentiment polarity, and word count.
- **News Search:** Full-text keyword search with category, sentiment, date, and sort filters.
- **Category Explorer:** Dynamic inspection of learned categories, corpus frequencies, TF-IDF terms, and reference articles.
- **Batch Upload:** `.csv` (tab or comma delimited) and `.txt` bulk classification with CSV and PDF report exports.
- **Prediction History & Settings:** Per-user persistent logs, detail modals, single/bulk delete, and Light/Dark theme persistence.

## 4. Technology Stack
- **Frontend:** React 18, Vite, React Router, Recharts, Lucide React, CSS Variables (`#043873`, `#FFFFFF`, `#212529`, `#4F9CF9`, `#A7CEFC`, `#FFE492`).
- **Backend:** Python 3.10+, FastAPI, SQLAlchemy ORM, Pydantic, python-jose (JWT), Passlib/Bcrypt, ReportLab.
- **Machine Learning:** Pandas, NumPy, Scikit-learn, NLTK, TextBlob, Joblib.
- **Database:** SQLite (default) with seamless PostgreSQL support via `DATABASE_URL`.

## 5. Folder Structure
```text
news-network-classification/
├── frontend/               # React + Vite SPA
├── backend/                # FastAPI REST API, SQLAlchemy models, PDF/CSV report generator
├── ml/                     # NLP preprocessing, training, evaluation, inference & Joblib artifacts
├── tests/                  # Automated unit and integration tests
├── data/                   # raw/news.csv (tab-separated) and processed/news_cleaned.csv
├── docs/                   # Documentation
├── .env.example            # Environment configuration template
└── README.md
```

## 6. Dataset Format
Place your tab-separated dataset at `data/raw/news.csv` with three columns:
`title<TAB>content<TAB>category`

## 7. Installation & Setup

### Step 1: Environment Configuration
```bash
cp .env.example .env
```

### Step 2: Train the Machine Learning Model
```bash
python -m venv .venv
source .venv/bin/activate        # Windows PowerShell: .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
python ml/train.py
```

### Step 3: Start the FastAPI Backend
```bash
cd backend
uvicorn app.main:app --reload --port 8000
```
API Swagger docs are available at `http://127.0.0.1:8000/docs`.

### Step 4: Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## 8. Running Tests
```bash
pytest tests/backend
```
