import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import type { ChatMessage } from "@/constants/agent";
import { getCustomKeyHeaders } from "@/lib/api-keys-client";
import { getStoredToken } from "@/lib/auth-client";

interface ApiErrorResponse {
  error?: string;
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as ApiErrorResponse;
    if (data.error) return data.error;
  } catch {
    // Fall back to HTTP status when body is not JSON
  }
  return `Request failed (${response.status})`;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      if (!base64) {
        reject(new Error("Failed to encode recorded audio."));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read recorded audio."));
    reader.readAsDataURL(blob);
  });
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function readAudioPayload(uri: string): Promise<{
  audioBase64: string;
  fileName: string;
  mimeType: string;
}> {
  if (Platform.OS === "web") {
    const audioResponse = await fetch(uri);
    const blob = await audioResponse.blob();
    const mimeType = blob.type || "audio/webm";
    const ext = mimeType.includes("mp4") ? "m4a" : "webm";
    const audioBase64 = await blobToBase64(blob);
    return { audioBase64, fileName: `recording.${ext}`, mimeType };
  }

  const file = new File(uri);
  const audioBase64 = await file.base64();
  return {
    audioBase64,
    fileName: "recording.m4a",
    mimeType: "audio/m4a",
  };
}

export async function transcribeAudio(uri: string): Promise<string> {
  const [payload, customHeaders] = await Promise.all([
    readAudioPayload(uri),
    getCustomKeyHeaders(),
  ]);

  const response = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...customHeaders },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const data = (await response.json()) as { text?: string };
  return (data.text ?? "").trim();
}

export async function requestAssistantReply(
  messages: ChatMessage[],
): Promise<string> {
  const [token, customHeaders] = await Promise.all([
    getStoredToken(),
    getCustomKeyHeaders(),
  ]);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...customHeaders,
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch("/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({
      messages: messages.map(({ role, content }) => ({ role, content })),
    }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const data = (await response.json()) as { reply?: string };
  return (data.reply ?? "").trim();
}

/**
 * Calls ElevenLabs via /api/speak and returns a local/blob URI ready for expo-audio playback.
 */
export async function synthesizeSpeech(text: string): Promise<string> {
  const customHeaders = await getCustomKeyHeaders();
  const response = await fetch("/api/speak", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...customHeaders },
    body: JSON.stringify({ text }),
  });

  if (!response.ok) {
    throw new Error(await readErrorMessage(response));
  }

  const data = (await response.json()) as {
    audioBase64?: string;
    mimeType?: string;
  };
  if (!data.audioBase64) {
    throw new Error("Empty audio response from speech service.");
  }

  const bytes = base64ToUint8Array(data.audioBase64);

  if (Platform.OS === "web") {
    const blob = new Blob([bytes], { type: data.mimeType || "audio/mpeg" });
    return URL.createObjectURL(blob);
  }

  const file = new File(Paths.cache, `reply-${Date.now()}.mp3`);
  file.create({ overwrite: true });
  await file.write(bytes);
  return file.uri;
}
