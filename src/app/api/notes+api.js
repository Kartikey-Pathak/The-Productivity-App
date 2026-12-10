import mongoose from "mongoose";

import { getTokenUserId } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { User } from "@/models/user";

async function getAuthedUser(request) {
  const userId = getTokenUserId(request);
  if (!userId) {
    return { error: Response.json({ error: "Unauthorized." }, { status: 401 }) };
  }

  await connectDB();
  const user = await User.findById(userId);
  if (!user) {
    return { error: Response.json({ error: "User not found." }, { status: 404 }) };
  }

  return { user };
}

export async function GET(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    return Response.json({ notes: user.myNotes || [] });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to load notes." },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    const payload = await request.json();
    const title = typeof payload?.title === "string" ? payload.title.trim() : "";
    const body = typeof payload?.body === "string" ? payload.body.trim() : "";

    if (!title && !body) {
      return Response.json(
        { error: "Note title or content is required." },
        { status: 400 },
      );
    }

    user.myNotes.push({
      title: title || "Untitled Note",
      body,
      updatedAt: new Date(),
    });
    await user.save();

    const note = user.myNotes[user.myNotes.length - 1];
    return Response.json({ note, notes: user.myNotes });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to save note." },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    const url = new URL(request.url);
    let noteId = url.searchParams.get("noteId");
    if (!noteId) {
      const payload = await request.json().catch(() => ({}));
      noteId = payload?.noteId;
    }

    if (!noteId || !mongoose.isValidObjectId(noteId)) {
      return Response.json({ error: "Valid noteId is required." }, { status: 400 });
    }

    user.myNotes.pull({ _id: noteId });
    await user.save();

    return Response.json({ deleted: true, notes: user.myNotes });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to delete note." },
      { status: 500 },
    );
  }
}
