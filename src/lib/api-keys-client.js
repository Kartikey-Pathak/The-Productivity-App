import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const KEY_MAP = {
  elevenlabs: "aura_user_elevenlabs_api_key",
  groq: "aura_user_groq_api_key",
};

async function readSecret(storageKey) {
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined") return "";
      return (window.localStorage.getItem(storageKey) || "").trim();
    }
    return ((await SecureStore.getItemAsync(storageKey)) || "").trim();
  } catch {
    return "";
  }
}

async function writeSecret(storageKey, value) {
  const clean = String(value || "").trim();
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return;
    if (clean) window.localStorage.setItem(storageKey, clean);
    else window.localStorage.removeItem(storageKey);
    return;
  }
  if (clean) {
    await SecureStore.setItemAsync(storageKey, clean);
  } else {
    await SecureStore.deleteItemAsync(storageKey);
  }
}

export async function getStoredApiKeys() {
  const [elevenLabsKey, groqKey] = await Promise.all([
    readSecret(KEY_MAP.elevenlabs),
    readSecret(KEY_MAP.groq),
  ]);
  return { elevenLabsKey, groqKey };
}

export async function saveUserApiKey(provider, value) {
  const storageKey = KEY_MAP[provider];
  if (!storageKey) throw new Error(`Unknown provider: ${provider}`);
  await writeSecret(storageKey, value);
}

export async function clearUserApiKey(provider) {
  await saveUserApiKey(provider, "");
}

export async function getCustomKeyHeaders() {
  const { elevenLabsKey, groqKey } = await getStoredApiKeys();
  const headers = {};
  if (elevenLabsKey) headers["x-elevenlabs-key"] = elevenLabsKey;
  if (groqKey) headers["x-groq-key"] = groqKey;
  return headers;
}
