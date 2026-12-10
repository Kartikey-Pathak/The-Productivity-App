import { createSessionToken, sendWelcomeEmail } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { getServerEnv } from "@/lib/env";
import { toPublicUser, User } from "@/models/user";

export async function GET() {
  const clientId = getServerEnv("GOOGLE_CLIENT_ID") || "";
  return Response.json({ clientId });
}

async function fetchGoogleProfile({ code, redirectUri, codeVerifier, accessToken }) {
  let tokenToUse = accessToken;

  if (!tokenToUse && code) {
    const clientId = getServerEnv("GOOGLE_CLIENT_ID");
    const clientSecret = getServerEnv("GOOGLE_CLIENT_SECRET");
    if (!clientId || !clientSecret) {
      throw new Error("Google OAuth credentials are missing in .env.");
    }

    const params = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri || "",
      grant_type: "authorization_code",
    });
    if (codeVerifier) {
      params.append("code_verifier", codeVerifier);
    }

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      throw new Error(
        tokenData.error_description || tokenData.error || "Google token exchange failed.",
      );
    }
    tokenToUse = tokenData.access_token;
  }

  if (!tokenToUse) {
    throw new Error("Missing Google authorization token.");
  }

  const profileRes = await fetch(
    "https://www.googleapis.com/oauth2/v3/userinfo",
    {
      headers: { Authorization: `Bearer ${tokenToUse}` },
    },
  );
  const profile = await profileRes.json();
  if (!profileRes.ok || !profile.email) {
    throw new Error("Could not read Google profile.");
  }

  return profile;
}

export async function POST(request) {
  try {
    const body = await request.json();
    const profile = await fetchGoogleProfile(body || {});

    await connectDB();

    const email = String(profile.email).trim().toLowerCase();
    let user = await User.findOne({ email });

    if (!user) {
      const baseName =
        profile.name?.trim() || email.split("@")[0] || "User";
      user = await User.create({
        username: baseName,
        email,
        googleId: profile.sub || null,
        avatar: profile.picture || null,
        chats: [],
        todos: [],
        myNotes: [],
        voiceRateLimit: {
          dailyLimitSeconds: null,
          usedSecondsToday: 0,
        },
      });
      sendWelcomeEmail(user.email, user.username);
    } else {
      let changed = false;
      if (!user.googleId && profile.sub) {
        user.googleId = profile.sub;
        changed = true;
      }
      if (profile.picture && user.avatar !== profile.picture) {
        user.avatar = profile.picture;
        changed = true;
      }
      if (changed) {
        await user.save();
      }
    }

    const token = createSessionToken(user);
    return Response.json({ token, user: toPublicUser(user) });
  } catch (error) {
    const message = error?.message || "Google authentication failed.";
    return Response.json({ error: message }, { status: 400 });
  }
}
