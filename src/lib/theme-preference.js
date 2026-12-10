import { File, Paths } from "expo-file-system";
import { useEffect, useState } from "react";
import { Appearance, Platform } from "react-native";

export const APPEARANCE_MODES = ["hybrid", "light", "dark"];

const STORAGE_KEY = "aura_appearance_mode_v1";
const FILE_NAME = "aura-appearance-v1.json";

let currentMode = "hybrid";
let hydrated = false;
const listeners = new Set();

const THEME_TOKENS = {
  hybrid: {
    mode: "hybrid",
    isDark: false,
    statusBar: "dark",
    surface: "#F5F5F3",
    card: "#FFFFFF",
    surfaceSecondary: "#EEEEEC",
    border: "#E5E5E2",
    ink: "#222321",
    inkSecondary: "#6B6C68",
    accent: "#8277C8",
    accentSoft: "#EAE7F8",
    accentDeep: "#5E53A2",
    error: "#A05E5E",
    heroBg: "#171819",
    heroBorder: "#343738",
    heroElevated: "#292C2D",
    heroInk: "#F5F5F3",
    heroInkSecondary: "#A6A8A7",
    heroButtonBg: "#FFFFFF",
    heroButtonInk: "#222321",
    heroStatusBar: "light",
    primaryActionBg: "#171819",
    primaryActionInk: "#F5F5F3",
    userBubbleBg: "#171819",
    userBubbleInk: "#F5F5F3",
    tabBg: "#171819",
    tabBorder: "#343738",
    tabPill: "#FFFFFF",
    tabActiveInk: "#222321",
    tabInactiveInk: "#A6A8A7",
    glassTint: "light",
  },
  light: {
    mode: "light",
    isDark: false,
    statusBar: "dark",
    surface: "#F5F5F3",
    card: "#FFFFFF",
    surfaceSecondary: "#EEEEEC",
    border: "#E5E5E2",
    ink: "#222321",
    inkSecondary: "#6B6C68",
    accent: "#8277C8",
    accentSoft: "#EAE7F8",
    accentDeep: "#5E53A2",
    error: "#A05E5E",
    heroBg: "#FFFFFF",
    heroBorder: "#E5E5E2",
    heroElevated: "#EEEEEC",
    heroInk: "#222321",
    heroInkSecondary: "#6B6C68",
    heroButtonBg: "#171819",
    heroButtonInk: "#F5F5F3",
    heroStatusBar: "dark",
    primaryActionBg: "#171819",
    primaryActionInk: "#F5F5F3",
    userBubbleBg: "#171819",
    userBubbleInk: "#F5F5F3",
    tabBg: "#FFFFFF",
    tabBorder: "#E5E5E2",
    tabPill: "#171819",
    tabActiveInk: "#FFFFFF",
    tabInactiveInk: "#6B6C68",
    glassTint: "light",
  },
  dark: {
    mode: "dark",
    isDark: true,
    statusBar: "light",
    surface: "#171819",
    card: "#202223",
    surfaceSecondary: "#292C2D",
    border: "#343738",
    ink: "#F5F5F3",
    inkSecondary: "#A6A8A7",
    accent: "#8277C8",
    accentSoft: "#2D2A42",
    accentDeep: "#C7C0F2",
    error: "#CB7777",
    heroBg: "#202223",
    heroBorder: "#343738",
    heroElevated: "#292C2D",
    heroInk: "#F5F5F3",
    heroInkSecondary: "#A6A8A7",
    heroButtonBg: "#FFFFFF",
    heroButtonInk: "#222321",
    heroStatusBar: "light",
    primaryActionBg: "#FFFFFF",
    primaryActionInk: "#222321",
    userBubbleBg: "#292C2D",
    userBubbleInk: "#F5F5F3",
    tabBg: "#202223",
    tabBorder: "#343738",
    tabPill: "#F5F5F3",
    tabActiveInk: "#171819",
    tabInactiveInk: "#A6A8A7",
    glassTint: "dark",
  },
};

function applySystemColorScheme(mode) {
  if (Platform.OS !== "web" && typeof Appearance.setColorScheme === "function") {
    Appearance.setColorScheme(mode === "dark" ? "dark" : "light");
  }
}

async function readStoredMode() {
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined") return null;
      return window.localStorage.getItem(STORAGE_KEY);
    }
    const file = new File(Paths.document, FILE_NAME);
    if (!file.exists) return null;
    const raw = await file.text();
    const parsed = raw ? JSON.parse(raw) : null;
    return typeof parsed?.mode === "string" ? parsed.mode : null;
  } catch {
    return null;
  }
}

async function writeStoredMode(mode) {
  try {
    if (Platform.OS === "web") {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(STORAGE_KEY, mode);
      }
      return;
    }
    const file = new File(Paths.document, FILE_NAME);
    file.create({ overwrite: true });
    await file.write(JSON.stringify({ mode }));
  } catch {
    // Ignore storage write errors
  }
}

export function getThemeTokens(mode) {
  return THEME_TOKENS[mode] || THEME_TOKENS.hybrid;
}

export async function setAppearanceMode(nextMode) {
  const clean = APPEARANCE_MODES.includes(nextMode) ? nextMode : "hybrid";
  currentMode = clean;
  hydrated = true;
  applySystemColorScheme(clean);
  listeners.forEach((listener) => listener(clean));
  await writeStoredMode(clean);
}

export function useAppearance() {
  const [mode, setMode] = useState(currentMode);

  useEffect(() => {
    listeners.add(setMode);
    if (!hydrated) {
      hydrated = true;
      void readStoredMode().then((saved) => {
        if (saved && APPEARANCE_MODES.includes(saved) && saved !== currentMode) {
          currentMode = saved;
          applySystemColorScheme(saved);
          listeners.forEach((listener) => listener(saved));
        }
      });
    }
    return () => listeners.delete(setMode);
  }, []);

  return {
    mode,
    palette: getThemeTokens(mode),
    setAppearance: setAppearanceMode,
  };
}
