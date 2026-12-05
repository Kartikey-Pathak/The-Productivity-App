import { getTokenUserId } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { toPublicUser, User } from "@/models/user";

export async function GET(request) {
  try {
    const userId = getTokenUserId(request);
    if (!userId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    return Response.json({ user: toPublicUser(user) });
  } catch (error) {
    const message = error?.message || "Failed to load user session.";
    return Response.json({ error: message }, { status: 500 });
  }
}
