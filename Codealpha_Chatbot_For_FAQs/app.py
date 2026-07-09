"""
AI College FAQ Chatbot - Backend
----------------------------------
Flask application that serves a chat UI and answers college-related
FAQs using TF-IDF vectorization + cosine similarity for intent matching.

Author: Placement Project
"""

import json
import re
import string
import os
from datetime import datetime

from flask import Flask, render_template, request, jsonify

import nltk
from nltk.corpus import stopwords
from nltk.stem import WordNetLemmatizer
from nltk.tokenize import word_tokenize

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

# --------------------------------------------------------------------------
# NLTK setup — download required corpora quietly on first run
# --------------------------------------------------------------------------
NLTK_RESOURCES = ["punkt", "punkt_tab", "stopwords", "wordnet", "omw-1.4"]
for resource in NLTK_RESOURCES:
    try:
        nltk.data.find(
            f"tokenizers/{resource}" if "punkt" in resource else
            f"corpora/{resource}"
        )
    except LookupError:
        try:
            nltk.download(resource, quiet=True)
        except Exception:
            pass

app = Flask(__name__)

lemmatizer = WordNetLemmatizer()

try:
    STOPWORDS = set(stopwords.words("english"))
except Exception:
    STOPWORDS = set()

# Keep a few informative words that are normally treated as stopwords
KEEP_WORDS = {"how", "what", "when", "where", "why", "who", "which", "is", "are", "do", "does"}
STOPWORDS = STOPWORDS - KEEP_WORDS


# --------------------------------------------------------------------------
# Data loading
# --------------------------------------------------------------------------
def load_faq_data():
    """Load FAQ dataset from JSON file."""
    data_path = os.path.join(os.path.dirname(__file__), "faq_data.json")
    with open(data_path, "r", encoding="utf-8") as f:
        return json.load(f)


FAQ_DATA = load_faq_data()
FAQS = FAQ_DATA.get("faqs", [])
FALLBACKS = FAQ_DATA.get("fallback_responses", ["I'm not sure about that."])
GREETINGS = FAQ_DATA.get("greetings", {"patterns": [], "responses": []})
THANKS = FAQ_DATA.get("thanks", {"patterns": [], "responses": []})

# Confidence threshold below which the fallback response is used
CONFIDENCE_THRESHOLD = 0.28


# --------------------------------------------------------------------------
# Text preprocessing
# --------------------------------------------------------------------------
def preprocess_text(text: str) -> str:
    """
    Clean, tokenize, remove stopwords/punctuation, and lemmatize text.
    Returns a normalized string ready for vectorization.
    """
    if not text:
        return ""

    text = text.lower().strip()
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()

    try:
        tokens = word_tokenize(text)
    except Exception:
        tokens = text.split()

    cleaned_tokens = []
    for token in tokens:
        if token in string.punctuation:
            continue
        if token in STOPWORDS and len(token) < 4:
            continue
        try:
            token = lemmatizer.lemmatize(token)
        except Exception:
            pass
        cleaned_tokens.append(token)

    return " ".join(cleaned_tokens)


# --------------------------------------------------------------------------
# Build the FAQ corpus (question + variations combined per FAQ entry)
# --------------------------------------------------------------------------
def build_corpus():
    """
    Build a list of (faq_index, processed_text) pairs — the main question
    plus every listed variation becomes its own document mapped back to
    the same FAQ answer. This lets TF-IDF catch synonyms/rephrasing.
    """
    corpus_texts = []
    corpus_map = []  # maps corpus index -> FAQ index

    for i, faq in enumerate(FAQS):
        all_phrases = [faq["question"]] + faq.get("variations", [])
        for phrase in all_phrases:
            processed = preprocess_text(phrase)
            if processed:
                corpus_texts.append(processed)
                corpus_map.append(i)

    return corpus_texts, corpus_map


CORPUS_TEXTS, CORPUS_MAP = build_corpus()

vectorizer = TfidfVectorizer()
if CORPUS_TEXTS:
    TFIDF_MATRIX = vectorizer.fit_transform(CORPUS_TEXTS)
else:
    TFIDF_MATRIX = None


# --------------------------------------------------------------------------
# Intent helpers (greetings / thanks) — quick keyword based check
# --------------------------------------------------------------------------
def check_simple_intent(user_message: str, intent_dict: dict):
    message = user_message.lower().strip()
    for pattern in intent_dict.get("patterns", []):
        if pattern in message:
            return True
    return False


def get_random_response(response_list):
    import random
    return random.choice(response_list) if response_list else ""


# --------------------------------------------------------------------------
# Core matching logic
# --------------------------------------------------------------------------
def get_best_answer(user_message: str):
    """
    Match the user's message against the FAQ corpus using TF-IDF +
    cosine similarity. Returns (answer, confidence, matched_question).
    """
    if check_simple_intent(user_message, GREETINGS):
        return get_random_response(GREETINGS.get("responses")), 1.0, None

    if check_simple_intent(user_message, THANKS):
        return get_random_response(THANKS.get("responses")), 1.0, None

    if TFIDF_MATRIX is None:
        return get_random_response(FALLBACKS), 0.0, None

    processed_query = preprocess_text(user_message)
    if not processed_query:
        return get_random_response(FALLBACKS), 0.0, None

    query_vector = vectorizer.transform([processed_query])
    similarities = cosine_similarity(query_vector, TFIDF_MATRIX).flatten()

    best_idx = similarities.argmax()
    best_score = float(similarities[best_idx])

    if best_score < CONFIDENCE_THRESHOLD:
        return get_random_response(FALLBACKS), best_score, None

    faq_index = CORPUS_MAP[best_idx]
    matched_faq = FAQS[faq_index]

    return matched_faq["answer"], best_score, matched_faq["question"]


# --------------------------------------------------------------------------
# Routes
# --------------------------------------------------------------------------
@app.route("/")
def index():
    """Render the chat UI."""
    return render_template("index.html")


@app.route("/chat", methods=["POST"])
def chat():
    """
    Chatbot API endpoint.
    Expects JSON: { "message": "user text" }
    Returns JSON: { "reply": "...", "confidence": 0.0-1.0,
                    "matched_question": "...", "timestamp": "..." }
    """
    try:
        payload = request.get_json(force=True, silent=True) or {}
        user_message = (payload.get("message") or "").strip()

        if not user_message:
            return jsonify({
                "success": False,
                "reply": "Please type a question so I can help you!",
                "confidence": 0.0,
                "matched_question": None,
                "timestamp": datetime.now().strftime("%I:%M %p")
            }), 400

        if len(user_message) > 500:
            return jsonify({
                "success": False,
                "reply": "That message is a bit too long. Could you shorten it?",
                "confidence": 0.0,
                "matched_question": None,
                "timestamp": datetime.now().strftime("%I:%M %p")
            }), 400

        answer, confidence, matched_question = get_best_answer(user_message)

        return jsonify({
            "success": True,
            "reply": answer,
            "confidence": round(confidence, 3),
            "matched_question": matched_question,
            "timestamp": datetime.now().strftime("%I:%M %p")
        }), 200

    except Exception as exc:
        app.logger.error(f"Error in /chat: {exc}")
        return jsonify({
            "success": False,
            "reply": "Oops! Something went wrong on my end. Please try again.",
            "confidence": 0.0,
            "matched_question": None,
            "timestamp": datetime.now().strftime("%I:%M %p")
        }), 500


@app.route("/health")
def health():
    """Simple health check endpoint."""
    return jsonify({"status": "ok", "faqs_loaded": len(FAQS)})


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=5000)
