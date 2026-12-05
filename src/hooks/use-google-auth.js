import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";

import { authenticateWithGoogle, getGoogleClientId } from "@/lib/auth-client";

WebBrowser.maybeCompleteAuthSession();

const GOOGLE_DISCOVERY = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
};

export function useGoogleAuth({ onSuccess, onError }) {
  const [clientId, setClientId] = useState("");
  const [configLoaded, setConfigLoaded] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const redirectUri = AuthSession.makeRedirectUri({ scheme: "myapp" });

  const [request, , promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: clientId || "pending",
      scopes: ["openid", "profile", "email"],
      responseType: AuthSession.ResponseType.Code,
      redirectUri,
    },
    GOOGLE_DISCOVERY,
  );

  useEffect(() => {
    let active = true;
    getGoogleClientId()
      .then((id) => {
        if (active) {
          setClientId(id);
          setConfigLoaded(true);
        }
      })
      .catch(() => {
        if (active) setConfigLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const startGoogleAuth = async () => {
    if (!configLoaded) return;
    if (!clientId) {
      onError("GOOGLE_CLIENT_ID is not set in .env.");
      return;
    }
    if (!request) {
      onError("Google Sign-In is still initializing. Try again.");
      return;
    }

    try {
      setGoogleLoading(true);
      const result = await promptAsync();

      if (result.type === "error") {
        onError(result.error?.message || "Google sign-in failed.");
        return;
      }

      if (result.type !== "success" || !result.params?.code) {
        return;
      }

      const user = await authenticateWithGoogle({
        code: result.params.code,
        redirectUri,
        codeVerifier: request.codeVerifier,
      });
      onSuccess(user);
    } catch (err) {
      onError(err?.message || "Google sign-in failed.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return { startGoogleAuth, googleLoading };
}
