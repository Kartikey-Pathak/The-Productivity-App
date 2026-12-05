import { createSessionToken, hashPassword, sendWelcomeEmail } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { toPublicUser, User } from "@/models/user";

export async function POST(request) {
  try {
    const body = await request.json();
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!username || !email || !password) {
      return Response.json(
        { error: "Username, email, and password are required." },
        { status: 400 },
      );
    }

    if (password.length < 6) {
      return Response.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 },
      );
    }

    await connectDB();

    const existing = await User.findOne({ email });
    if (existing) {
      return Response.json(
        { error: "An account with this email already exists." },
        { status: 409 },
      );
    }

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      username,
      email,
      password: hashedPassword,
      chats: [],
      todos: [],
      myNotes: [],
      voiceRateLimit: {
        dailyLimitSeconds: null,
        usedSecondsToday: 0,
      },
    });

    // Fire welcome email cleanly without delaying or breaking signup
    sendWelcomeEmail(user.email, user.username);

    const token = createSessionToken(user);
    return Response.json({ token, user: toPublicUser(user) }, { status: 201 });
  } catch (error) {
    const message = error?.message || "Failed to create account.";
    return Response.json({ error: message }, { status: 500 });
  }
}
