import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "agent_auth_token";
const USER_KEY = "agent_auth_user";
const authListeners = new Set();

export function subscribeAuth(listener) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function notifyAuth(isSignedIn) {
  authListeners.forEach((listener) => listener(isSignedIn));
}

async function setItem(key, value) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(key, value);
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key) {
  if (Platform.OS === "web") {
    if (typeof window === "undefined") return null;
    return window.localStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function removeItem(key) {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(key);
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

async function postJson(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function saveSession(token, user) {
  await setItem(TOKEN_KEY, token);
  await setItem(USER_KEY, JSON.stringify(user));
  notifyAuth(true);
}

export async function getStoredUser() {
  try {
    const raw = await getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function getStoredToken() {
  return getItem(TOKEN_KEY);
}

export async function authedFetch(url, options = {}) {
  const token = await getStoredToken();
  if (!token) {
    throw new Error("Please sign in again.");
  }

  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
    ...(options.headers || {}),
  };

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function signUpUser({ username, email, password }) {
  const data = await postJson("/api/auth/signup", {
    username,
    email,
    password,
  });
  await saveSession(data.token, data.user);
  return data.user;
}

export async function loginUser({ email, password }) {
  const data = await postJson("/api/auth/login", { email, password });
  await saveSession(data.token, data.user);
  return data.user;
}

export async function getGoogleClientId() {
  const response = await fetch("/api/auth/google");
  const data = await response.json().catch(() => ({}));
  return data.clientId || "";
}

export async function authenticateWithGoogle(payload) {
  const data = await postJson("/api/auth/google", payload);
  await saveSession(data.token, data.user);
  return data.user;
}

export async function fetchCurrentUser() {
  const token = await getStoredToken();
  if (!token) return null;

  const response = await fetch("/api/auth/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return null;

  const data = await response.json().catch(() => ({}));
  if (data.user) {
    await setItem(USER_KEY, JSON.stringify(data.user));
    return data.user;
  }
  return null;
}

export async function logoutUser() {
  await removeItem(TOKEN_KEY);
  await removeItem(USER_KEY);
  notifyAuth(false);
}
