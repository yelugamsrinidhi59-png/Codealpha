# 🌐 LinguaFlow — AI Language Translation Web App

A modern, production-grade translation web app that translates text across
20+ languages in real time — built with a Flask backend, a live translation
API, and a polished glassmorphism SaaS-style frontend.

---

## ✨ Features

- **Real Translation API** — Powered by the **MyMemory Translation API** by
  default (100% free, no API key, no signup — works out of the box), with a
  ready-to-flip switch to **LibreTranslate** or **Google Cloud Translate** —
  just set one env var and add your key.
- **All Indian Languages** — Every language of India's 8th Schedule is in
  the dropdown: Hindi, Bengali, Telugu, Marathi, Tamil, Urdu, Gujarati,
  Kannada, Odia, Punjabi, Malayalam, Assamese, Maithili, Sanskrit, Nepali,
  Konkani, Sindhi, Dogri, Kashmiri, Manipuri, Bodo, and Santali — plus 16
  major world languages.
- **Auto Language Detection** — Leave "From" on `Detect Language` and the
  backend detects the source language **entirely offline** (via the
  `langdetect` library — no extra API call, no extra delay).
- **Two-Panel Editor** — Google-Translate-style side-by-side input/output
  panels with independent toolbars.
- **Swap Languages 🔄** — Instantly flip source ⇄ target (and the text along
  with it) with one click.
- **Copy to Clipboard 📋** — One-click copy of the translated text with a
  toast confirmation.
- **Text-to-Speech 🔊** — Listen to the translated text using the browser's
  built-in speech synthesis, in the target language's voice.
- **Live Character Counter** — Tracks input length against a 5000-character
  cap.
- **Loading Spinner** — Visual feedback on the Translate button while the
  request is in flight.
- **Toast Notifications** — Clean, non-blocking notifications for copy
  success, errors, and API failures.
- **Robust Error Handling** — Empty input, oversized text, API timeouts,
  provider outages, and missing API keys are all handled gracefully with
  clear messages — the UI never just breaks.
- **Fully Responsive** — Adapts cleanly from widescreen desktop down to
  mobile, panels stack vertically on small screens.

---

## 🛠️ Tech Stack

| Layer      | Technology                                      |
|------------|--------------------------------------------------|
| Backend    | Python, Flask, `requests`, `python-dotenv`, `langdetect` |
| Translation| MyMemory Translation API (swap-in: LibreTranslate, Google Cloud Translate v2) |
| Frontend   | HTML5, CSS3 (glassmorphism/gradient), Vanilla JS |
| Browser API| Web Speech API (`speechSynthesis`) for TTS       |

---

## 📁 Project Structure

```
translator-app/
│
├── app.py                 # Flask backend — translation proxy + language list
├── requirements.txt         # Python dependencies
├── .env.example             # Copy to .env to configure provider/API keys
├── README.md
│
├── templates/
│   └── index.html          # Two-panel translator UI markup
│
└── static/
    ├── style.css            # Glassmorphism / gradient SaaS styling
    └── script.js            # Translate, swap, copy, TTS, toasts logic
```

---

## 🚀 How to Run

**1. Unzip / open the project**

```bash
cd translator-app
```

**2. Create a virtual environment (recommended)**

```bash
python -m venv venv

# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

**3. Install dependencies**

```bash
pip install -r requirements.txt
```

**4. (Optional) Configure environment variables**

```bash
cp .env.example .env
```

By default the app uses the free **MyMemory Translation API** — no key,
no signup, works out of the box, and handles all 22 Indian languages plus
16 world languages. Optionally add your email to raise the free daily quota
from 1,000 to 10,000 words/day:

```env
MYMEMORY_EMAIL=you@example.com
```

To use **Google Cloud Translate** instead, edit `.env`:

```env
TRANSLATE_PROVIDER=google
GOOGLE_TRANSLATE_API_KEY=your_key_here
```

> ⚠️ Note: the public `libretranslate.com` hosted API now requires a paid
> API key for `/translate` requests, so it's no longer the default. If you
> self-host your own LibreTranslate instance, set `TRANSLATE_PROVIDER=libretranslate`
> and point `LIBRETRANSLATE_URL` at it.

**5. Run the app**

```bash
python app.py
```

**6. Open in your browser**

```
http://127.0.0.1:5000
```

---

## 🔌 API Reference

### `GET /`
Renders the translator UI.

### `GET /languages`
Returns the list of supported languages (live from the provider, with a
static fallback if the provider is unreachable).

```json
{
  "success": true,
  "languages": [{ "code": "en", "name": "English" }, ...],
  "source": "live"
}
```

### `POST /translate`
**Request body:**
```json
{ "text": "Hello, how are you?", "source": "auto", "target": "hi" }
```

**Response:**
```json
{
  "success": true,
  "translated_text": "नमस्ते, आप कैसे हैं?",
  "detected_language": "en",
  "source": "auto",
  "target": "hi",
  "time_taken": 0.42
}
```

**Error response example:**
```json
{ "success": false, "error": "empty_input", "message": "Please enter some text to translate." }
```

### `GET /health`
Basic health check — returns `{ "status": "ok", "provider": "libretranslate" }`.

---

## 🔁 Swapping Translation Providers

The backend is written provider-agnostically:

- `translate_with_mymemory()` — default, free, no key required
- `translate_with_libretranslate()` — needs a paid key on the public instance, or self-host for free
- `translate_with_google()` — production-grade, requires `GOOGLE_TRANSLATE_API_KEY`

Switch providers anytime by changing `TRANSLATE_PROVIDER` in `.env` — no
other code changes needed anywhere in the app.

---
