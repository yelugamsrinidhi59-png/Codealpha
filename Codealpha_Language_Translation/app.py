import time

from flask import Flask, render_template, request, jsonify
from deep_translator import GoogleTranslator
from langdetect import detect, DetectorFactory

DetectorFactory.seed = 0

app = Flask(__name__)

REQUEST_TIMEOUT = 12

SUPPORTED_LANGUAGES = [
    {"code": "auto", "name": "Detect Language"},
    {"code": "en", "name": "English"},

    # Indian Languages
    {"code": "hi", "name": "Hindi"},
    {"code": "bn", "name": "Bengali"},
    {"code": "te", "name": "Telugu"},
    {"code": "ta", "name": "Tamil"},
    {"code": "kn", "name": "Kannada"},
    {"code": "ml", "name": "Malayalam"},
    {"code": "mr", "name": "Marathi"},
    {"code": "gu", "name": "Gujarati"},
    {"code": "pa", "name": "Punjabi"},
    {"code": "ur", "name": "Urdu"},
    {"code": "or", "name": "Odia"},
    {"code": "as", "name": "Assamese"},
    {"code": "ne", "name": "Nepali"},
    {"code": "sa", "name": "Sanskrit"},
    {"code": "ks", "name": "Kashmiri"},
    {"code": "sd", "name": "Sindhi"},
    {"code": "mai", "name": "Maithili"},
    {"code": "gom", "name": "Konkani"},
    {"code": "doi", "name": "Dogri"},
    {"code": "mni", "name": "Manipuri"},
    {"code": "brx", "name": "Bodo"},
    {"code": "sat", "name": "Santali"},

    # World Languages
    {"code": "es", "name": "Spanish"},
    {"code": "fr", "name": "French"},
    {"code": "de", "name": "German"},
    {"code": "it", "name": "Italian"},
    {"code": "pt", "name": "Portuguese"},
    {"code": "ru", "name": "Russian"},
    {"code": "zh-CN", "name": "Chinese (Simplified)"},
    {"code": "ja", "name": "Japanese"},
    {"code": "ko", "name": "Korean"},
    {"code": "ar", "name": "Arabic"},
    {"code": "tr", "name": "Turkish"},
    {"code": "nl", "name": "Dutch"},
    {"code": "pl", "name": "Polish"},
    {"code": "vi", "name": "Vietnamese"},
    {"code": "th", "name": "Thai"},
    {"code": "id", "name": "Indonesian"},
]


VALID_CODES = {lang["code"] for lang in SUPPORTED_LANGUAGES}


def detect_language_local(text):
    """
    Detect language locally.
    """
    try:
        return detect(text)
    except Exception:
        return "en"


def translate_text(text, source_lang, target_lang):
    """
    Translate using Google Translate (Free)
    """

    if source_lang == "auto":
        translated = GoogleTranslator(
            source="auto",
            target=target_lang
        ).translate(text)

        detected = detect_language_local(text)

        return translated, detected

    translated = GoogleTranslator(
        source=source_lang,
        target=target_lang
    ).translate(text)

    return translated, source_lang
@app.route("/")
def index():
    """Render main page"""
    return render_template("index.html")


@app.route("/languages", methods=["GET"])
def get_languages():
    """Return supported languages"""
    return jsonify({
        "success": True,
        "languages": SUPPORTED_LANGUAGES
    })


@app.route("/translate", methods=["POST"])
def translate():

    start_time = time.time()

    try:
        payload = request.get_json(force=True, silent=True) or {}

        text = (payload.get("text") or "").strip()
        source_lang = payload.get("source", "auto")
        target_lang = payload.get("target", "en")

        # Empty input
        if not text:
            return jsonify({
                "success": False,
                "error": "empty_input",
                "message": "Please enter some text."
            }), 400

        # Max length
        if len(text) > 5000:
            return jsonify({
                "success": False,
                "error": "text_too_long",
                "message": "Maximum 5000 characters allowed."
            }), 400

        # Validate language codes
        if source_lang not in VALID_CODES:
            return jsonify({
                "success": False,
                "message": "Invalid source language."
            }), 400

        if target_lang not in VALID_CODES:
            return jsonify({
                "success": False,
                "message": "Invalid target language."
            }), 400

        # Same language
        if source_lang == target_lang and source_lang != "auto":
            return jsonify({
                "success": True,
                "translated_text": text,
                "detected_language": None,
                "source": source_lang,
                "target": target_lang,
                "time_taken": round(time.time() - start_time, 2)
            })

        translated_text, detected_language = translate_text(
            text,
            source_lang,
            target_lang
        )

        return jsonify({
            "success": True,
            "translated_text": translated_text,
            "detected_language": detected_language,
            "source": source_lang,
            "target": target_lang,
            "time_taken": round(time.time() - start_time, 2)
        })

    except Exception as e:
        app.logger.error(str(e))

        return jsonify({
            "success": False,
            "error": "translation_failed",
            "message": str(e)
        }), 500
@app.route("/health")
def health():
    """Health Check"""
    return jsonify({
        "status": "ok",
        "service": "Google Translate",
        "version": "1.0"
    })


if __name__ == "__main__":
    app.run(
        debug=True,
        host="0.0.0.0",
        port=5000
    )