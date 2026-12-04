import { AGENT_CONFIG } from "@/constants/agent";
import { getServerEnv } from "@/lib/env";

const GROQ_BASE_URL = "https://api.groq.com/openai/v1";

export interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

function getGroqApiKey(): string {
  const key = getServerEnv("GROQ_API", "GROQ_API_KEY");
  if (!key) {
    throw new Error(
      "Missing GROQ_API in .env. Set GROQ_API=your_key and restart the server.",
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
): Promise<string> {
  const apiKey = getGroqApiKey();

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

export async function chatWithGroq(
  messages: GroqChatMessage[],
  options?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  },
): Promise<string> {
  const apiKey = getGroqApiKey();

  const model = options?.model ?? AGENT_CONFIG.llmModel;
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: options?.temperature ?? AGENT_CONFIG.temperature,
    max_tokens: options?.maxTokens ?? AGENT_CONFIG.maxTokens,
  };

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
    choices?: { message?: { content?: string } }[];
  };
  return (data.choices?.[0]?.message?.content ?? "").trim();
}
