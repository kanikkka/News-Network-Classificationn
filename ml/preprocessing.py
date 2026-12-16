"""
NLP Text Preprocessing Module for News Network Classification.
Implements deterministic, production-grade cleaning:
1. Combine title and content
2. Convert text to lowercase
3. Remove URLs
4. Remove digits and punctuation
5. Remove unnecessary whitespace
6. Stopword removal & lemmatization (uses local NLTK data if available, otherwise Scikit-Learn ENGLISH_STOP_WORDS)
"""
import re
import string
from typing import List, Tuple
import nltk
from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer
from sklearn.feature_extraction.text import ENGLISH_STOP_WORDS

URL_PATTERN = re.compile(r"https?://\S+|www\.\S+", flags=re.IGNORECASE)
DIGIT_PUNCT_PATTERN = re.compile(r"[\d" + re.escape(string.punctuation) + r"]+")
WHITESPACE_PATTERN = re.compile(r"\s+")

_STOPWORDS = None
_LEMMATIZER = None


def _ensure_nlp_resources() -> Tuple[set, WordNetLemmatizer | None]:
    global _STOPWORDS, _LEMMATIZER
    if _STOPWORDS is not None:
        return _STOPWORDS, _LEMMATIZER

    try:
        sw = set(stopwords.words("english"))
    except LookupError:
        sw = set(ENGLISH_STOP_WORDS)

    try:
        lem = WordNetLemmatizer()
        lem.lemmatize("articles")
    except LookupError:
        lem = None

    _STOPWORDS = sw
    _LEMMATIZER = lem
    return _STOPWORDS, _LEMMATIZER


def combine_title_and_content(title: str | None, content: str | None) -> str:
    t = (title or "").strip()
    c = (content or "").strip()
    if t and c:
        return f"{t} {c}"
    return t or c


def clean_text(text: str, remove_stopwords: bool = True, lemmatize: bool = True) -> str:
    """
    Clean raw news text following the exact pipeline specification:
    - Lowercase conversion
    - URL removal
    - Digits and punctuation removal
    - Unnecessary whitespace normalization
    - Stopword filtering & lemmatization
    """
    if not text or not isinstance(text, str):
        return ""

    # 1. Convert text to lowercase
    cleaned = text.lower()
    # 2. Remove URLs
    cleaned = URL_PATTERN.sub(" ", cleaned)
    # 3. Remove digits and punctuation
    cleaned = DIGIT_PUNCT_PATTERN.sub(" ", cleaned)
    # 4. Remove unnecessary whitespace
    cleaned = WHITESPACE_PATTERN.sub(" ", cleaned).strip()

    if not cleaned:
        return ""

    tokens = cleaned.split(" ")
    if remove_stopwords or lemmatize:
        sw, lem = _ensure_nlp_resources()
        processed_tokens: List[str] = []
        for tok in tokens:
            if len(tok) <= 1:
                continue
            if remove_stopwords and tok in sw:
                continue
            if lemmatize and lem is not None:
                tok = lem.lemmatize(tok)
            processed_tokens.append(tok)
        return " ".join(processed_tokens)

    return " ".join(t for t in tokens if len(t) > 1)


def preprocess_article(title: str | None, content: str | None) -> str:
    combined = combine_title_and_content(title, content)
    return clean_text(combined)
