import { fetchVocabulary, saveAnswer, updateWord, getAppPassword, setAppPassword, clearAppPassword } from "./api.js";

const $ = (id) => document.getElementById(id);
const ui = {
  appShell: $("app-shell"),
  loginDialog: $("login-dialog"),
  loginForm: $("login-form"),
  loginInput: $("app-password"),
  loginMessage: $("login-message"),
  loginSubmit: $("login-submit"),
  counter: $("word-counter"),
  score: $("word-score"),
  english: $("english-word"),
  answerArea: $("answer-area"),
  luxembourgish: $("luxembourgish-word"),
  reveal: $("reveal-button"),
  actions: $("answer-actions"),
  known: $("known-button"),
  unknown: $("unknown-button"),
  skip: $("skip-button"),
  edit: $("edit-button"),
  feedback: $("feedback"),
  knownCount: $("known-count"),
  availableCount: $("available-count"),
  skippedCount: $("skipped-count"),
  note: $("connection-note"),
  dialog: $("edit-dialog"),
  editForm: $("edit-form"),
  editLux: $("edit-luxembourgish"),
  editEnglish: $("edit-english"),
  editMessage: $("edit-message"),
  saveEdit: $("save-edit"),
  cancelEdit: $("cancel-edit"),
  toast: $("toast"),
  install: $("install-button")
};

let words = [];
let currentWord = null;
let answerRevealed = false;
let busy = false;
let deferredInstallPrompt = null;
let toastTimeout;

function eligibleWords() {
  return words.filter((word) => word.score < 999);
}

function chooseWeightedWord() {
  const pool = eligibleWords();
  if (!pool.length) return null;

  const totalWeight = pool.reduce((sum, word) => sum + 1 / (1 + Math.max(0, word.score)), 0);
  let pick = Math.random() * totalWeight;
  for (const word of pool) {
    pick -= 1 / (1 + Math.max(0, word.score));
    if (pick <= 0) return word;
  }
  return pool[pool.length - 1];
}

function updateStats() {
  const known = words.filter((word) => word.score > 0 && word.score < 999).length;
  const skipped = words.filter((word) => word.score >= 999).length;
  ui.knownCount.textContent = String(known);
  ui.availableCount.textContent = String(eligibleWords().length);
  ui.skippedCount.textContent = String(skipped);
}

function setBusy(value) {
  busy = value;
  [ui.reveal, ui.known, ui.unknown, ui.skip, ui.edit, ui.saveEdit].forEach((button) => {
    if (button) button.disabled = value;
  });
}

function setFeedback(message = "") {
  ui.feedback.textContent = message;
}

function showToast(message) {
  ui.toast.textContent = message;
  ui.toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => ui.toast.classList.remove("visible"), 2600);
}

function renderNextWord() {
  currentWord = chooseWeightedWord();
  answerRevealed = false;
  setFeedback("");

  if (!currentWord) {
    ui.counter.textContent = "Practice complete";
    ui.score.hidden = true;
    ui.english.textContent = "You are all caught up.";
    ui.answerArea.hidden = true;
    ui.reveal.hidden = true;
    ui.actions.hidden = true;
    ui.skip.hidden = true;
    ui.edit.hidden = true;
    updateStats();
    return;
  }

  ui.counter.textContent = `${eligibleWords().length} words in your learning pool`;
  ui.score.textContent = `Score ${currentWord.score}`;
  ui.score.hidden = false;
  ui.english.textContent = currentWord.english;
  ui.luxembourgish.textContent = currentWord.luxembourgish;
  ui.answerArea.hidden = true;
  ui.reveal.hidden = false;
  ui.reveal.disabled = false;
  ui.actions.hidden = true;
  ui.skip.hidden = true;
  ui.edit.hidden = false;
  ui.edit.disabled = false;
  ui.reveal.textContent = "Reveal Luxembourgish";
  updateStats();
}

function revealAnswer() {
  if (!currentWord || busy || answerRevealed) return;
  answerRevealed = true;
  ui.luxembourgish.textContent = currentWord.luxembourgish;
  ui.answerArea.hidden = false;
  ui.reveal.hidden = true;
  ui.actions.hidden = false;
  ui.skip.hidden = false;
}

async function recordAnswer(action) {
  if (!currentWord || busy) return;
  const answeredWord = currentWord;
  setBusy(true);
  setFeedback("Saving…");
  try {
    const result = await saveAnswer(answeredWord.id, action);
    const updated = result.word;
    if (updated && Number.isFinite(Number(updated.score))) {
      answeredWord.score = Number(updated.score);
    } else if (action === "known") {
      answeredWord.score += 10;
    } else if (action === "skip") {
      answeredWord.score = 999;
    }
    setFeedback(action === "known" ? "Marked as known." : action === "skip" ? "Word skipped." : "Marked as unknown.");
    renderNextWord();
  } catch (error) {
    setFeedback(error.message);
    showToast("Your answer was not confirmed. Please try again.");
  } finally {
    setBusy(false);
  }
}

function openEditor() {
  if (!currentWord || busy) return;
  ui.editLux.value = currentWord.luxembourgish;
  ui.editEnglish.value = currentWord.english;
  ui.editMessage.textContent = "";
  ui.dialog.showModal();
  ui.editLux.focus();
}

async function submitEdit(event) {
  event.preventDefault();
  if (!currentWord || busy) return;
  const luxembourgish = ui.editLux.value.trim();
  const english = ui.editEnglish.value.trim();
  if (!luxembourgish || !english) {
    ui.editMessage.textContent = "Both fields are required.";
    return;
  }

  setBusy(true);
  ui.editMessage.textContent = "Saving changes…";
  try {
    await updateWord(currentWord.id, luxembourgish, english);
    currentWord.luxembourgish = luxembourgish;
    currentWord.english = english;
    ui.english.textContent = english;
    ui.luxembourgish.textContent = luxembourgish;
    ui.editMessage.textContent = "Saved to Notion. Your score has not changed.";
    showToast("Word updated.");
    window.setTimeout(() => ui.dialog.close(), 550);
  } catch (error) {
    ui.editMessage.textContent = error.message;
  } finally {
    setBusy(false);
  }
}

async function connectWithPassword(password) {
  ui.loginMessage.textContent = "Connecting to Notion…";
  ui.loginSubmit.disabled = true;
  setAppPassword(password);

  try {
    words = await fetchVocabulary();
    if (!words.length) {
      throw new Error("No vocabulary was found. Check that your Notion database contains words and that the connection has access.");
    }
    ui.loginDialog.close();
    ui.appShell.hidden = false;
    ui.note.textContent = "Connected to your Notion vocabulary.";
    renderNextWord();
  } catch (error) {
    if (error.status === 401) {
      clearAppPassword();
      ui.loginInput.value = "";
      ui.loginMessage.textContent = "Incorrect password. Please try again.";
    } else {
      ui.loginMessage.textContent = error.message;
    }
    if (!ui.loginDialog.open) ui.loginDialog.showModal();
    ui.loginInput.focus();
  } finally {
    ui.loginSubmit.disabled = false;
  }
}

async function start() {
  const savedPassword = getAppPassword();
  if (savedPassword) {
    await connectWithPassword(savedPassword);
  } else {
    ui.loginDialog.showModal();
    ui.loginInput.focus();
  }
}

ui.loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const password = ui.loginInput.value;
  if (password) connectWithPassword(password);
});

ui.reveal.addEventListener("click", revealAnswer);
ui.known.addEventListener("click", () => recordAnswer("known"));
ui.unknown.addEventListener("click", () => recordAnswer("unknown"));
ui.skip.addEventListener("click", () => recordAnswer("skip"));
ui.edit.addEventListener("click", openEditor);
ui.editForm.addEventListener("submit", submitEdit);
ui.cancelEdit.addEventListener("click", () => ui.dialog.close());
ui.dialog.addEventListener("click", (event) => {
  if (event.target === ui.dialog) ui.dialog.close();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  ui.install.hidden = false;
});
ui.install.addEventListener("click", async () => {
  if (!deferredInstallPrompt) return;
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  ui.install.hidden = true;
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((error) => {
      console.warn("Service worker registration failed:", error);
    });
  });
}

start();