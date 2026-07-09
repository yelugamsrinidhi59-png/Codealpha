# 🎓 CampusMind — AI College FAQ Chatbot

An intelligent, chat-based virtual assistant that answers common college
queries (admissions, fees, hostel, placements, courses, and more) using
**NLP-based semantic matching** rather than rigid keyword rules. Built with
a Flask backend and a modern, ChatGPT-style responsive frontend.

---

## ✨ Features

- **Smart NLP Matching** — Uses NLTK preprocessing (tokenization, stopword
  removal, lemmatization) combined with **TF-IDF vectorization** and
  **cosine similarity** to understand question variations, synonyms, and
  rephrased queries — not just exact keyword matches.
- **Confidence-Based Fallback** — If the model isn't confident about a
  match, it gracefully returns a helpful fallback message instead of a
  wrong answer.
- **Rich FAQ Knowledge Base** — 20 realistic college FAQs covering
  admissions, fees, hostel, placements, scholarships, library, transport,
  attendance, and more — each with multiple phrasing variations.
- **Modern Chat UI** — ChatGPT-style interface with:
  - Left/right chat bubbles for bot & user
  - Animated typing indicator
  - Message timestamps
  - Match-confidence indicator on bot replies
  - Gradient, glassmorphism-styled layout
  - Quick-question suggestion chips
  - Fully responsive (desktop + mobile)
- **Clean REST API** — Simple `/chat` POST endpoint returning structured
  JSON, with proper error handling and input validation.
- **Session Persistence** — Chat history persists across page refresh
  within the same browser tab (using `sessionStorage`).

---

## 🛠️ Tech Stack

| Layer      | Technology                                   |
|------------|-----------------------------------------------|
| Backend    | Python, Flask                                 |
| NLP        | NLTK (tokenization, stopwords, lemmatization) |
| ML Matching| scikit-learn (TF-IDF + Cosine Similarity)     |
| Frontend   | HTML5, CSS3, Vanilla JavaScript               |
| Data       | JSON-based FAQ knowledge base                 |

---

## 📁 Project Structure

```
college-chatbot/
│
├── app.py                 # Flask backend + NLP/TF-IDF matching engine
├── faq_data.json           # FAQ knowledge base (questions, variations, answers)
├── requirements.txt         # Python dependencies
│
├── templates/
│   └── index.html          # Chat UI markup
│
├── static/
│   ├── style.css            # Modern gradient/glassmorphism styling
│   └── script.js            # Chat logic, typing animation, API calls
│
└── README.md
```

---

## 🚀 How to Run

**1. Clone / unzip the project**

```bash
cd college-chatbot
```

**2. Create a virtual environment (recommended)**

```bash
python -m venv venv

# Activate it
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate
```

**3. Install dependencies**

```bash
pip install -r requirements.txt
```

**4. Run the app**

```bash
python app.py
```

> On first run, the app automatically downloads the required NLTK
> corpora (`punkt`, `stopwords`, `wordnet`). This needs an internet
> connection just for that one-time setup.

**5. Open in your browser**

```
http://127.0.0.1:5000
```

That's it — start chatting with the bot! 🎉

---

## 🧠 How the Matching Engine Works

1. **Preprocessing** — Incoming text is lowercased, cleaned of punctuation,
   tokenized, stripped of stopwords, and lemmatized.
2. **Corpus Building** — Every FAQ's main question *and* its listed
   variations are preprocessed into a combined TF-IDF corpus, all mapped
   back to the same answer.
3. **Similarity Scoring** — The user's processed query is vectorized and
   compared against the corpus using cosine similarity.
4. **Confidence Threshold** — If the best match score is below `0.28`,
   the bot returns a smart fallback response instead of guessing.
5. **Special Intents** — Greetings ("hi", "hello") and gratitude
   ("thanks") are detected separately for a more natural conversation feel.

---

## 🔌 API Reference

### `GET /`
Renders the chat UI.

### `POST /chat`
**Request body:**
```json
{ "message": "What is the fee structure?" }
```

**Response:**
```json
{
  "success": true,
  "reply": "The annual tuition fee ranges from ₹80,000 to ₹1,50,000...",
  "confidence": 0.742,
  "matched_question": "What is the fee structure for the college?",
  "timestamp": "04:32 PM"
}
```

