import { AGENT_CONFIG } from "@/constants/agent";
import { chatWithGroq, type GroqChatMessage } from "@/lib/groq";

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

    const systemPrompt =
      typeof body.systemPrompt === "string" && body.systemPrompt.trim()
        ? body.systemPrompt.trim()
        : AGENT_CONFIG.systemPrompt;

    const messages: GroqChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...trimmedHistory,
    ];

    const reply = await chatWithGroq(messages, {
      model:
        typeof body.model === "string" && body.model.trim()
          ? body.model.trim()
          : undefined,
    });

    return Response.json({ reply });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
