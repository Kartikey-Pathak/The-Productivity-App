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

    return Response.json({ todos: user.todos || [] });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to load to-dos." },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    const body = await request.json();
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    if (!text) {
      return Response.json(
        { error: "To-do text is required." },
        { status: 400 },
      );
    }

    user.todos.push({ text, done: false });
    await user.save();

    const todo = user.todos[user.todos.length - 1];
    return Response.json({ todo, todos: user.todos });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to add to-do." },
      { status: 500 },
    );
  }
}

export async function PATCH(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    const body = await request.json();
    const { todoId, done } = body || {};
    if (!todoId || !mongoose.isValidObjectId(todoId)) {
      return Response.json({ error: "Valid todoId is required." }, { status: 400 });
    }

    const todo = user.todos.id(todoId);
    if (!todo) {
      return Response.json({ error: "To-do not found." }, { status: 404 });
    }

    todo.done = typeof done === "boolean" ? done : !todo.done;
    await user.save();

    return Response.json({ todo, todos: user.todos });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to update to-do." },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  try {
    const { user, error } = await getAuthedUser(request);
    if (error) return error;

    const url = new URL(request.url);
    let todoId = url.searchParams.get("todoId");
    if (!todoId) {
      const body = await request.json().catch(() => ({}));
      todoId = body?.todoId;
    }

    if (!todoId || !mongoose.isValidObjectId(todoId)) {
      return Response.json({ error: "Valid todoId is required." }, { status: 400 });
    }

    user.todos.pull({ _id: todoId });
    await user.save();

    return Response.json({ deleted: true, todos: user.todos });
  } catch (err) {
    return Response.json(
      { error: err?.message || "Failed to delete to-do." },
      { status: 500 },
    );
  }
}
