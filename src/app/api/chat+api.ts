import { AGENT_CONFIG } from "@/constants/agent";
import { runAssistantWithProductivityTools } from "@/lib/ai-todos";
import { getTokenUserId } from "@/lib/auth-server";
import { connectDB } from "@/lib/db";
import { User } from "@/models/user";

interface ChatRequestBody {
  messages?: { role: "user" | "assistant"; content: string }[];
  systemPrompt?: string;
  model?: string;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as ChatRequestBody;
    const history = Array.isArray(body.messages) ? body.messages : [];

    if (history.length === 0) {
      return Response.json(
        { error: "At least one message is required." },
        { status: 400 },
      );
    }

    const trimmedHistory = history
      .slice(-AGENT_CONFIG.maxHistoryMessages)
      .filter(
        (m) =>
          (m.role === "user" || m.role === "assistant") &&
          typeof m.content === "string" &&
          m.content.trim().length > 0,
      )
      .map((m) => ({ role: m.role, content: m.content.trim() }));

    if (trimmedHistory.length === 0) {
      return Response.json(
        { error: "Messages cannot be empty." },
        { status: 400 },
      );
    }

    const basePrompt =
      typeof body.systemPrompt === "string" && body.systemPrompt.trim()
        ? body.systemPrompt.trim()
        : AGENT_CONFIG.systemPrompt;

    const userId = getTokenUserId(request);
    let user = null;
    if (userId) {
      await connectDB();
      user = await User.findById(userId);
    }

    const customGroqKey = request.headers.get("x-groq-key")?.trim() || undefined;
    const { reply, addedTodos, addedNotes } =
      await runAssistantWithProductivityTools({
        basePrompt,
        history: trimmedHistory,
        user,
        apiKey: customGroqKey,
        model:
          typeof body.model === "string" && body.model.trim()
            ? body.model.trim()
            : undefined,
      });

    if (user && (addedTodos.length > 0 || addedNotes.length > 0)) {
      await user.save();
    }

    return Response.json({ reply, addedTodos, addedNotes });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
