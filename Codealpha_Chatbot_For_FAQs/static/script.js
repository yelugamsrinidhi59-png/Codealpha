/* ==========================================================================
   CampusMind — Chat Client Logic
   ========================================================================== */

const chatWindow = document.getElementById("chatWindow");
const chatForm = document.getElementById("chatForm");
const chatInput = document.getElementById("chatInput");
const sendBtn = document.getElementById("sendBtn");
const suggestionList = document.getElementById("suggestionList");
const clearChatBtn = document.getElementById("clearChatBtn");

const STORAGE_KEY = "campusmind_chat_history";

/* --------------------------------------------------------------------------
   Utilities
   -------------------------------------------------------------------------- */
function getCurrentTime() {
  return new Date().toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function escapeHTML(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function scrollToBottom() {
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

/* --------------------------------------------------------------------------
   Rendering messages
   -------------------------------------------------------------------------- */
function renderMessage({ sender, text, time, confidence }) {
  const row = document.createElement("div");
  row.className = `msg-row ${sender}`;

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = sender === "bot" ? "🤖" : "🙂";

  const content = document.createElement("div");
  content.className = "msg-content";

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  bubble.innerHTML = escapeHTML(text).replace(/\n/g, "<br>");

  const meta = document.createElement("div");
  meta.className = "msg-time";
  let metaText = time;
  meta.textContent = metaText;

  content.appendChild(bubble);

  if (sender === "bot" && typeof confidence === "number") {
    const confTag = document.createElement("div");
    confTag.className = "confidence-tag";
    const pct = Math.round(confidence * 100);
    let icon = "🟢";
    if (pct < 50) icon = "🟠";
    if (pct === 100) icon = "";
    confTag.textContent = confidence < 1 ? `${icon} Match confidence: ${pct}%` : "";
    if (confTag.textContent) content.appendChild(confTag);
  }

  content.appendChild(meta);

  row.appendChild(avatar);
  row.appendChild(content);
  chatWindow.appendChild(row);
  scrollToBottom();
}

function showTypingIndicator() {
  const row = document.createElement("div");
  row.className = "msg-row bot";
  row.id = "typingRow";

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = "🤖";

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble typing-bubble";
  bubble.innerHTML = `
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
  `;

  row.appendChild(avatar);
  row.appendChild(bubble);
  chatWindow.appendChild(row);
  scrollToBottom();
}

function removeTypingIndicator() {
  const row = document.getElementById("typingRow");
  if (row) row.remove();
}

/* --------------------------------------------------------------------------
   Persistence (in-memory per session using sessionStorage)
   -------------------------------------------------------------------------- */
function saveHistory(history) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  } catch (e) {
    /* storage unavailable — fail silently */
  }
}

function loadHistory() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

let history = loadHistory();

function persistAndRender(entry) {
  history.push(entry);
  saveHistory(history);
  renderMessage(entry);
}

/* --------------------------------------------------------------------------
   Initial welcome message
   -------------------------------------------------------------------------- */
function initChat() {
  if (history.length === 0) {
    persistAndRender({
      sender: "bot",
      text: "Hello! 👋 I'm your College FAQ Assistant. Ask me anything about admissions, fees, hostel life, placements, courses, or campus facilities!",
      time: getCurrentTime(),
      confidence: 1,
    });
  } else {
    history.forEach(renderMessage);
  }
}

/* --------------------------------------------------------------------------
   Sending messages
   -------------------------------------------------------------------------- */
async function sendMessage(message) {
  if (!message.trim()) return;

  persistAndRender({
    sender: "user",
    text: message,
    time: getCurrentTime(),
  });

  chatInput.value = "";
  sendBtn.disabled = true;

  showTypingIndicator();

  try {
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });

    const data = await response.json();

    // Simulate a natural typing delay proportional to reply length
    const delay = Math.min(1400, 400 + (data.reply?.length || 0) * 6);
    await new Promise((resolve) => setTimeout(resolve, delay));

    removeTypingIndicator();

    persistAndRender({
      sender: "bot",
      text: data.reply || "Sorry, I couldn't process that.",
      time: data.timestamp || getCurrentTime(),
      confidence: typeof data.confidence === "number" ? data.confidence : undefined,
    });
  } catch (error) {
    removeTypingIndicator();
    persistAndRender({
      sender: "bot",
      text: "⚠️ I couldn't reach the server. Please check your connection and try again.",
      time: getCurrentTime(),
    });
  } finally {
    sendBtn.disabled = false;
    chatInput.focus();
  }
}

/* --------------------------------------------------------------------------
   Event listeners
   -------------------------------------------------------------------------- */
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  sendMessage(chatInput.value);
});

suggestionList.addEventListener("click", (e) => {
  const chip = e.target.closest(".suggestion-chip");
  if (!chip) return;
  const question = chip.getAttribute("data-q");
  sendMessage(question);
});

clearChatBtn.addEventListener("click", () => {
  history = [];
  saveHistory(history);
  chatWindow.innerHTML = "";
  initChat();
});

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
initChat();
chatInput.focus();
