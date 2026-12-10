import mongoose from "mongoose";

import { AGENT_CONFIG } from "@/constants/agent";
import { runAssistantWithProductivityTools } from "@/lib/ai-todos";
import { getTokenUserId } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { User } from "@/models/user";

function buildChatTitle(text) {
  const clean = String(text || "").trim().replace(/\s+/g, " ");
  if (!clean) return "New Chat";
  return clean.slice(0, 18);
}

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

    const chats = [...(user.chats || [])].sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
    );
    return Response.json({ chats });
  } catch (error) {
    return Response.json(
      { error: error?.message || "Failed to load chats." },
      { status: 500 },
    );
  }
}

export async function POST(request) {
  try {
    const userId = getTokenUserId(request);
    if (!userId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    const body = await request.json();
    const { chatId, messages, title, saveOnly } = body || {};
    const incoming = Array.isArray(messages) ? messages : [];

    const normalized = incoming
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof (m.text ?? m.content) === "string" &&
          String(m.text ?? m.content).trim().length > 0,
      )
      .map((m) => ({
        role: m.role,
        text: String(m.text ?? m.content).trim(),
      }));

    if (normalized.length === 0) {
      return Response.json(
        { error: "At least one message is required." },
        { status: 400 },
      );
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    let chatDoc =
      chatId && mongoose.isValidObjectId(chatId) ? user.chats.id(chatId) : null;
    if (!chatDoc) {
      const firstUser = normalized.find((m) => m.role === "user");
      user.chats.push({
        title: title ? buildChatTitle(title) : buildChatTitle(firstUser?.text),
        messages: [],
        updatedAt: new Date(),
      });
      chatDoc = user.chats[user.chats.length - 1];
    }

    // Background voice conversation save: append spoken turn directly
    if (saveOnly) {
      normalized.forEach((m) => {
        chatDoc.messages.push({ role: m.role, text: m.text });
      });
      if (!chatDoc.title || chatDoc.title === "New Chat") {
        const firstUser = normalized.find((m) => m.role === "user");
        chatDoc.title = buildChatTitle(firstUser?.text);
      }
      chatDoc.updatedAt = new Date();
      await user.save();
      return Response.json({ chat: chatDoc.toObject() });
    }

    // Standard text chat: add latest user message, query LLM, save reply, todos & notes
    const latestUserMsg = normalized[normalized.length - 1];
    const llmHistory = normalized
      .slice(-AGENT_CONFIG.maxHistoryMessages)
      .map((m) => ({ role: m.role, content: m.text }));

    const customGroqKey = request.headers.get("x-groq-key")?.trim() || undefined;
    const { reply, addedTodos, addedNotes } =
      await runAssistantWithProductivityTools({
        basePrompt: AGENT_CONFIG.chatSystemPrompt,
        history: llmHistory,
        user,
        apiKey: customGroqKey,
        maxTokens: 1400,
      });
    if (!reply) {
      throw new Error("Assistant returned an empty reply. Please try again.");
    }

    chatDoc.messages.push({ role: "user", text: latestUserMsg.text });
    chatDoc.messages.push({ role: "assistant", text: reply });
    if (!chatDoc.title || chatDoc.title === "New Chat") {
      chatDoc.title = buildChatTitle(latestUserMsg.text);
    }
    chatDoc.updatedAt = new Date();

    await user.save();
    return Response.json({
      reply,
      addedTodos,
      addedNotes,
      chat: chatDoc.toObject(),
    });
  } catch (error) {
    console.error("[/api/chats POST]", error);
    return Response.json(
      { error: error?.message || "Chat request failed." },
      { status: 500 },
    );
  }
}

export async function DELETE(request) {
  try {
    const userId = getTokenUserId(request);
    if (!userId) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    const url = new URL(request.url);
    let chatId = url.searchParams.get("chatId");
    if (!chatId) {
      const body = await request.json().catch(() => ({}));
      chatId = body?.chatId;
    }

    if (!chatId) {
      return Response.json({ error: "chatId is required." }, { status: 400 });
    }

    await connectDB();
    const user = await User.findById(userId);
    if (!user) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    user.chats.pull({ _id: chatId });
    await user.save();

    return Response.json({ deleted: true, chatId });
  } catch (error) {
    return Response.json(
      { error: error?.message || "Failed to delete chat." },
      { status: 500 },
    );
  }
}
