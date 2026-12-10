import { File, Paths } from "expo-file-system";
import { Platform } from "react-native";

import { subscribeAuth } from "@/lib/auth-client";

export function createJsonArrayCache({ webKey, fileName }) {
  const getFile = () => new File(Paths.document, fileName);

  const read = async () => {
    try {
      if (Platform.OS === "web") {
        if (typeof window === "undefined") return null;
        const raw = window.localStorage.getItem(webKey);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed) ? parsed : null;
      }

      const file = getFile();
      if (!file.exists) return null;
      const raw = await file.text();
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const write = async (items) => {
    try {
      const payload = JSON.stringify(Array.isArray(items) ? items : []);
      if (Platform.OS === "web") {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(webKey, payload);
        }
        return;
      }

      const file = getFile();
      file.create({ overwrite: true });
      await file.write(payload);
    } catch {
      // Ignore cache write failures so network/UI state keeps working
    }
  };

  const clear = async () => {
    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem(webKey);
        }
        return;
      }

      const file = getFile();
      if (file.exists) {
        file.delete();
      }
    } catch {
      // Ignore cache clear failures
    }
  };

  subscribeAuth((isSignedIn) => {
    if (!isSignedIn) {
      void clear();
    }
  });

  return { read, write, clear };
}
