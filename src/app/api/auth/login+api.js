import { createSessionToken, verifyPassword } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { toPublicUser, User } from "@/models/user";

export async function POST(request) {
  try {
    const body = await request.json();
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return Response.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }

    await connectDB();

    const user = await User.findOne({ email });
    if (!user) {
      return Response.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    if (!user.password) {
      return Response.json(
        { error: "This account uses Google Sign-In. Please continue with Google." },
        { status: 401 },
      );
    }

    const isValid = await verifyPassword(password, user.password);
    if (!isValid) {
      return Response.json(
        { error: "Invalid email or password." },
        { status: 401 },
      );
    }

    const token = createSessionToken(user);
    return Response.json({ token, user: toPublicUser(user) });
  } catch (error) {
    const message = error?.message || "Login failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
