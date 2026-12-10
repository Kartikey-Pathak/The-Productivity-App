import { getCustomKeyHeaders } from "@/lib/api-keys-client";
import { authedFetch } from "@/lib/auth-client";

export async function loadUserChats() {
  const data = await authedFetch("/api/chats", { method: "GET" });
  return Array.isArray(data.chats) ? data.chats : [];
}

export async function sendChatMessage({ chatId, messages, title }) {
  const headers = await getCustomKeyHeaders();
  return authedFetch("/api/chats", {
    method: "POST",
    headers,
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
