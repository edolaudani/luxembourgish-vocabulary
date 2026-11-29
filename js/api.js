const API_BASE_URL = "https://luxembourgish-learning.e-laudani27.workers.dev";
const PASSWORD_KEY = "luxembourgishVocabularyPassword";

export function getAppPassword() {
  return sessionStorage.getItem(PASSWORD_KEY) || "";
}

export function setAppPassword(password) {
  sessionStorage.setItem(PASSWORD_KEY, password);
}

export function clearAppPassword() {
  sessionStorage.removeItem(PASSWORD_KEY);
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        "X-App-Password": getAppPassword(),
        ...(options.headers || {})
      }
    });
  } catch {
    throw new Error("Cannot reach the vocabulary service. Check your internet connection.");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(payload.error || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function fetchVocabulary() {
  const payload = await request("/api/v1/vocabulary");
  if (!Array.isArray(payload.words)) {
    throw new Error("The vocabulary service returned an unexpected response.");
  }
  return payload.words.map((word) => ({
    id: word.id,
    luxembourgish: String(word.luxembourgish ?? "").trim(),
    english: String(word.english ?? "").trim(),
    score: Number(word.score ?? 0)
  })).filter((word) => word.id && word.luxembourgish && word.english && Number.isFinite(word.score));
}

export async function saveAnswer(id, action) {
  return request("/api/v1/answer", {
    method: "POST",
    body: JSON.stringify({ id, action, requestId: crypto.randomUUID() })
  });
}

export async function updateWord(id, luxembourgish, english) {
  return request("/api/v1/word", {
    method: "PATCH",
    body: JSON.stringify({ id, luxembourgish, english })
  });
}
