/* ==========================================================================
   LinguaFlow — Client Logic
   ========================================================================== */

const sourceLangSelect = document.getElementById("sourceLang");
const targetLangSelect = document.getElementById("targetLang");
const swapBtn = document.getElementById("swapBtn");
const inputText = document.getElementById("inputText");
const outputText = document.getElementById("outputText");
const charCount = document.getElementById("charCount");
const detectedLangEl = document.getElementById("detectedLang");
const translateBtn = document.getElementById("translateBtn");
const clearBtn = document.getElementById("clearBtn");
const pasteBtn = document.getElementById("pasteBtn");
const copyBtn = document.getElementById("copyBtn");
const speakBtn = document.getElementById("speakBtn");
const toastContainer = document.getElementById("toastContainer");

let languageMap = {}; // code -> name
let debounceTimer = null;
let lastTranslatedText = "";
let currentUtterance = null;

/* --------------------------------------------------------------------------
   Toast notifications
   -------------------------------------------------------------------------- */
function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast ${type === "error" ? "error" : ""}`;
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => toast.remove(), 2800);
}

/* --------------------------------------------------------------------------
   Load languages into dropdowns
   -------------------------------------------------------------------------- */
async function loadLanguages() {
  try {
    const res = await fetch("/languages");
    const data = await res.json();
    const languages = data.languages || [];

    languages.forEach((lang) => {
      languageMap[lang.code] = lang.name;

      const opt1 = document.createElement("option");
      opt1.value = lang.code;
      opt1.textContent = lang.name;
      sourceLangSelect.appendChild(opt1);

      if (lang.code !== "auto") {
        const opt2 = document.createElement("option");
        opt2.value = lang.code;
        opt2.textContent = lang.name;
        targetLangSelect.appendChild(opt2);
      }
    });

    sourceLangSelect.value = "auto";
    targetLangSelect.value = languages.find((l) => l.code === "hi") ? "hi" : (languages[1]?.code || "en");
  } catch (err) {
    showToast("Couldn't load language list.", "error");
  }
}

/* --------------------------------------------------------------------------
   Character count
   -------------------------------------------------------------------------- */
inputText.addEventListener("input", () => {
  charCount.textContent = inputText.value.length;
});

/* --------------------------------------------------------------------------
   Swap languages
   -------------------------------------------------------------------------- */
swapBtn.addEventListener("click", () => {
  if (sourceLangSelect.value === "auto") {
    showToast("Can't swap from auto-detect. Pick a specific source language first.", "error");
    return;
  }

  const tempLang = sourceLangSelect.value;
  sourceLangSelect.value = targetLangSelect.value;
  targetLangSelect.value = tempLang;

  const tempText = inputText.value;
  const outCurrentText = outputText.textContent.trim();
  if (outCurrentText && !outputText.querySelector(".placeholder-text")) {
    inputText.value = outCurrentText;
    charCount.textContent = inputText.value.length;
    setOutputPlaceholder();
  }
});

/* --------------------------------------------------------------------------
   Clear / Paste
   -------------------------------------------------------------------------- */
clearBtn.addEventListener("click", () => {
  inputText.value = "";
  charCount.textContent = "0";
  setOutputPlaceholder();
  detectedLangEl.textContent = "";
  inputText.focus();
});

pasteBtn.addEventListener("click", async () => {
  try {
    const clipText = await navigator.clipboard.readText();
    inputText.value = clipText;
    charCount.textContent = clipText.length;
    inputText.focus();
  } catch (err) {
    showToast("Clipboard access denied by browser.", "error");
  }
});

/* --------------------------------------------------------------------------
   Output helpers
   -------------------------------------------------------------------------- */
function setOutputPlaceholder() {
  outputText.innerHTML = '<span class="placeholder-text">Your translation will appear here...</span>';
}

function setOutputText(text) {
  outputText.textContent = text;
}

/* --------------------------------------------------------------------------
   Copy translation
   -------------------------------------------------------------------------- */
copyBtn.addEventListener("click", async () => {
  const text = outputText.textContent.trim();
  if (!text || outputText.querySelector(".placeholder-text")) {
    showToast("Nothing to copy yet.", "error");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied to clipboard! 📋");
  } catch (err) {
    showToast("Couldn't copy. Try selecting manually.", "error");
  }
});

/* --------------------------------------------------------------------------
   Text-to-speech
   -------------------------------------------------------------------------- */

// ISO 639-1 -> BCP-47 mapping. The Web Speech API matches voices far more
// reliably against a full locale tag ("hi-IN") than a bare code ("hi").
const BCP47_MAP = {
  en: "en-US", hi: "hi-IN", bn: "bn-IN", te: "te-IN", mr: "mr-IN",
  ta: "ta-IN", ur: "ur-IN", gu: "gu-IN", kn: "kn-IN", or: "or-IN",
  pa: "pa-IN", ml: "ml-IN", as: "as-IN", ne: "ne-NP", sa: "sa-IN",
  sd: "sd-IN", es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT",
  pt: "pt-PT", ru: "ru-RU", zh: "zh-CN", ja: "ja-JP", ko: "ko-KR",
  ar: "ar-SA", tr: "tr-TR", nl: "nl-NL", pl: "pl-PL", vi: "vi-VN",
  th: "th-TH", id: "id-ID",
};

let availableVoices = [];

function refreshVoices() {
  if ("speechSynthesis" in window) {
    availableVoices = window.speechSynthesis.getVoices();
  }
}

if ("speechSynthesis" in window) {
  refreshVoices();
  // Voices load asynchronously in most browsers — this fires once they're ready.
  window.speechSynthesis.onvoiceschanged = refreshVoices;
}

function pickBestVoice(bcp47) {
  if (!availableVoices.length) return null;
  const langPrefix = bcp47.split("-")[0];
  return (
    availableVoices.find((v) => v.lang === bcp47) ||
    availableVoices.find((v) => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase())) ||
    null
  );
}

// Chrome has a long-standing bug where speech synthesis silently stops
// after ~15s on longer text. Nudging pause/resume periodically works
// around it without affecting Firefox/Safari/Edge.
let chromeKeepAliveTimer = null;

function startChromeKeepAlive() {
  stopChromeKeepAlive();
  chromeKeepAliveTimer = setInterval(() => {
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.pause();
      window.speechSynthesis.resume();
    }
  }, 12000);
}

function stopChromeKeepAlive() {
  if (chromeKeepAliveTimer) {
    clearInterval(chromeKeepAliveTimer);
    chromeKeepAliveTimer = null;
  }
}

speakBtn.addEventListener("click", () => {
  const text = outputText.textContent.trim();
  if (!text || outputText.querySelector(".placeholder-text")) {
    showToast("Nothing to read yet.", "error");
    return;
  }

  if (!("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) {
    showToast("Text-to-speech isn't supported in this browser.", "error");
    return;
  }

  // If this tab is already speaking, treat a second click as "stop".
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
    stopChromeKeepAlive();
    speakBtn.classList.remove("active");
    return;
  }

  window.speechSynthesis.cancel();
  refreshVoices();

  const bcp47 = BCP47_MAP[targetLangSelect.value] || targetLangSelect.value || "en-US";

  currentUtterance = new SpeechSynthesisUtterance(text);
  currentUtterance.lang = bcp47;
  currentUtterance.rate = 1;
  currentUtterance.pitch = 1;

  const matchedVoice = pickBestVoice(bcp47);
  if (matchedVoice) {
    currentUtterance.voice = matchedVoice;
  } else {
    showToast(`No installed voice for "${languageMap[targetLangSelect.value] || bcp47}" — using the browser's default voice.`);
  }

  speakBtn.classList.add("active");
  startChromeKeepAlive();

  currentUtterance.onend = () => {
    speakBtn.classList.remove("active");
    stopChromeKeepAlive();
  };

  currentUtterance.onerror = (e) => {
    speakBtn.classList.remove("active");
    stopChromeKeepAlive();
    if (e.error === "not-allowed" || e.error === "audio-busy") {
      showToast("Playback was blocked. Click the speaker icon again to retry.", "error");
    } else if (e.error === "language-unavailable" || e.error === "voice-unavailable") {
      showToast("This language's voice isn't available on your device.", "error");
    } else {
      showToast("Couldn't play audio. If you're in an embedded preview (e.g. VS Code's Simple Browser), open the app in Chrome/Edge/Firefox directly.", "error");
    }
  };

  // speak() can silently no-op if called before the voice list is ready
  // on some Chromium builds — a micro-delay after refreshVoices() avoids it.
  setTimeout(() => window.speechSynthesis.speak(currentUtterance), 30);
});

/* --------------------------------------------------------------------------
   Translation request
   -------------------------------------------------------------------------- */
async function performTranslate() {
  const text = inputText.value.trim();

  if (!text) {
    showToast("Please enter some text first.", "error");
    return;
  }

  const source = sourceLangSelect.value;
  const target = targetLangSelect.value;

  translateBtn.classList.add("loading");
  translateBtn.disabled = true;

  try {
    const res = await fetch("/translate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, source, target }),
    });

    const data = await res.json();

    if (!data.success) {
      setOutputPlaceholder();
      showToast(data.message || "Translation failed.", "error");
      return;
    }

    setOutputText(data.translated_text);
    lastTranslatedText = data.translated_text;

    if (data.detected_language && source === "auto") {
      const name = languageMap[data.detected_language] || data.detected_language;
      detectedLangEl.textContent = `Detected: ${name}`;
    } else {
      detectedLangEl.textContent = "";
    }

    showToast("Translated successfully ✓");
  } catch (err) {
    setOutputPlaceholder();
    showToast("Network error. Please check your connection.", "error");
  } finally {
    translateBtn.classList.remove("loading");
    translateBtn.disabled = false;
  }
}

translateBtn.addEventListener("click", performTranslate);

/* --------------------------------------------------------------------------
   Keyboard shortcut: Ctrl/Cmd + Enter to translate
   -------------------------------------------------------------------------- */
inputText.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
    e.preventDefault();
    performTranslate();
  }
});

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */
loadLanguages();
