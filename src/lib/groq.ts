import { AGENT_CONFIG } from "@/constants/agent";
import { getServerEnv } from "@/lib/env";

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export interface GroqToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface GroqToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

export interface GroqChatMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  tool_calls?: GroqToolCall[];
  tool_call_id?: string;
}

function getGroqApiKey(apiKeyOverride?: string): string {
  const custom = apiKeyOverride?.trim();
  if (custom) return custom;

  const key = getServerEnv("GROQ_API", "GROQ_API_KEY");
  if (!key) {
    throw new Error(
      "Missing GROQ_API in .env. Set GROQ_API=your_key or add your own key in Settings.",
    );
  }
  return key;
}

async function parseGroqError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      error?: { message?: string };
      message?: string;
    };
    return (
      data.error?.message ||
      data.message ||
      `Groq API error (${response.status})`
    );
  } catch {
    return `Groq API error (${response.status})`;
  }
}

interface WhisperSegment {
  text?: string;
  no_speech_prob?: number;
  avg_logprob?: number;
}

export async function transcribeAudioWithGroq(
  file: Blob,
  fileName: string,
  language?: string,
  apiKeyOverride?: string,
): Promise<string> {
  const apiKey = getGroqApiKey(apiKeyOverride);

  const formData = new FormData();
  formData.append("file", file, fileName);
  formData.append("model", AGENT_CONFIG.sttModel);
  formData.append("response_format", "verbose_json");
  formData.append("temperature", "0");
  if (language) {
    formData.append("language", language);
  }

  const response = await fetch(`${GROQ_BASE_URL}/audio/transcriptions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(await parseGroqError(response));
  }

  const data = (await response.json()) as {
    text?: string;
    segments?: WhisperSegment[];
  };

  // Filter out background-noise segments with high no-speech probability or low confidence
  const segments = Array.isArray(data.segments) ? data.segments : [];
  const rawText =
    segments.length > 0
      ? segments
          .filter(
            (seg) =>
              (seg.no_speech_prob ?? 0) < 0.6 && (seg.avg_logprob ?? 0) > -1.0,
          )
          .map((seg) => seg.text ?? "")
          .join(" ")
          .trim()
      : (data.text ?? "").trim();

  // Require at least one real alphanumeric word so stray noise punctuation is ignored
  if (!/[\p{L}\p{N}]{2,}/u.test(rawText)) {
    return "";
  }

  return rawText;
}

export async function chatWithGroqTools(
  messages: GroqChatMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    tools?: GroqToolDefinition[];
    toolChoice?: "auto" | "none";
    apiKey?: string;
  },
): Promise<{ content: string; toolCalls: GroqToolCall[] }> {
  const apiKey = getGroqApiKey(options?.apiKey);

  const model = options?.model ?? AGENT_CONFIG.llmModel;
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: options?.temperature ?? AGENT_CONFIG.temperature,
    max_tokens: options?.maxTokens ?? AGENT_CONFIG.maxTokens,
  };

  if (options?.tools?.length) {
    payload.tools = options.tools;
    payload.tool_choice = options.toolChoice ?? "auto";
  }

  if (model.startsWith("openai/gpt-oss-")) {
    payload.reasoning_effort = AGENT_CONFIG.reasoningEffort;
  }

  const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(await parseGroqError(response));
  }

  const data = (await response.json()) as {
    choices?: {
      message?: {
        content?: string | null;
        tool_calls?: GroqToolCall[];
      };
    }[];
  };

  const message = data.choices?.[0]?.message;
  return {
    content: (message?.content ?? "").trim(),
    toolCalls: Array.isArray(message?.tool_calls) ? message.tool_calls : [],
  };
}

export async function chatWithGroq(
  messages: GroqChatMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
    apiKey?: string;
  },
): Promise<string> {
  const result = await chatWithGroqTools(messages, options);
  return result.content;
}

export interface GroqUsage {
  limitRequests: number;
  remainingRequests: number;
  usedRequests: number;
  limitTokens: number;
  remainingTokens: number;
  usedTokens: number;
  resetRequests: string;
  resetTokens: string;
  region: string;
  model: string;
}

export async function getGroqUsage(apiKeyOverride?: string): Promise<GroqUsage> {
  const apiKey = getGroqApiKey(apiKeyOverride);
  const model = AGENT_CONFIG.llmModel;

  const response = await fetch(`${GROQ_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: "ping" }],
      max_tokens: 1,
    }),
  });

  if (!response.ok) {
    throw new Error(await parseGroqError(response));
  }

  const limitRequests = Number(
    response.headers.get("x-ratelimit-limit-requests") || 0,
  );
  const remainingRequests = Number(
    response.headers.get("x-ratelimit-remaining-requests") || 0,
  );
  const limitTokens = Number(
    response.headers.get("x-ratelimit-limit-tokens") || 0,
  );
  const remainingTokens = Number(
    response.headers.get("x-ratelimit-remaining-tokens") || 0,
  );

  return {
    limitRequests,
    remainingRequests,
    usedRequests: Math.max(0, limitRequests - remainingRequests),
    limitTokens,
    remainingTokens,
    usedTokens: Math.max(0, limitTokens - remainingTokens),
    resetRequests: response.headers.get("x-ratelimit-reset-requests") || "",
    resetTokens: response.headers.get("x-ratelimit-reset-tokens") || "",
    region: response.headers.get("x-groq-region") || "",
    model,
  };
}
