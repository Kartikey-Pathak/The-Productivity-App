import { getStoredToken } from "@/lib/auth-client";

async function authedFetch(url, options = {}) {
  const token = await getStoredToken();
  if (!token) {
    throw new Error("Please sign in again to save chats.");
  }

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function loadUserChats() {
  const data = await authedFetch("/api/chats", { method: "GET" });
  return Array.isArray(data.chats) ? data.chats : [];
}

export async function sendChatMessage({ chatId, messages, title }) {
  return authedFetch("/api/chats", {
    method: "POST",
    body: JSON.stringify({ chatId, messages, title }),
  });
}

export async function saveVoiceTurn({ chatId, title, userText, assistantText }) {
  return authedFetch("/api/chats", {
    method: "POST",
    body: JSON.stringify({
      chatId,
      title,
      saveOnly: true,
      messages: [
        { role: "user", text: userText },
        { role: "assistant", text: assistantText },
      ],
    }),
  });
}

export async function deleteUserChat(chatId) {
  return authedFetch(`/api/chats?chatId=${encodeURIComponent(chatId)}`, {
    method: "DELETE",
  });
}
