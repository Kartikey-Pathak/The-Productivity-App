import { useEffect, useState } from "react";

import {
  fetchCurrentUser,
  getStoredToken,
  getStoredUser,
  subscribeAuth,
} from "@/lib/auth-client";

export function useIsSignedIn() {
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    let active = true;

    getStoredToken().then((token) => {
      if (active) setIsSignedIn(Boolean(token));
    });

    const unsubscribe = subscribeAuth((signedIn) => {
      if (active) setIsSignedIn(signedIn);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return isSignedIn;
}

export function useSessionUser() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    let active = true;

    getStoredUser().then((cached) => {
      if (active && cached) setUser(cached);
    });

    fetchCurrentUser()
      .then((fresh) => {
        if (active && fresh) setUser(fresh);
      })
      .catch(() => {
        // Keep cached user when offline
      });

    return () => {
      active = false;
    };
  }, []);

  return user;
}
