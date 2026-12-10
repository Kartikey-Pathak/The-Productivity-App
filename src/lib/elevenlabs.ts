import { AGENT_CONFIG } from "@/constants/agent";
import { getServerEnv } from "@/lib/env";

const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1";

function getElevenLabsApiKey(apiKeyOverride?: string): string {
  const custom = apiKeyOverride?.trim();
  if (custom) return custom;

  const key = getServerEnv("ELEVEN_LAB", "ELEVENLABS_API_KEY");
  if (!key) {
    throw new Error(
      "Missing ELEVEN_LAB in .env. Set ELEVEN_LAB=your_key or add your own key in Settings.",
    );
  }
  return key;
}

async function parseElevenLabsError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      detail?: { message?: string } | string;
      message?: string;
    };
    if (typeof data.detail === "string") return data.detail;
    return (
      data.detail?.message ||
      data.message ||
      `ElevenLabs API error (${response.status})`
    );
  } catch {
    return `ElevenLabs API error (${response.status})`;
  }
}

export async function synthesizeSpeechWithElevenLabs(
  text: string,
  voiceId: string = AGENT_CONFIG.elevenLabs.voiceId,
  apiKeyOverride?: string,
): Promise<Uint8Array> {
  const apiKey = getElevenLabsApiKey(apiKeyOverride);
  const { modelId, outputFormat, stability, similarityBoost } =
    AGENT_CONFIG.elevenLabs;

  const url = `${ELEVENLABS_BASE_URL}/text-to-speech/${encodeURIComponent(voiceId)}?output_format=${encodeURIComponent(outputFormat)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "audio/mpeg",
      "xi-api-key": apiKey,
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: {
        stability,
        similarity_boost: similarityBoost,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(await parseElevenLabsError(response));
  }

  return new Uint8Array(await response.arrayBuffer());
}

export interface ElevenLabsUsage {
  characterCount: number;
  characterLimit: number;
  remainingCharacters: number;
  tier: string;
  nextResetUnix: number | null;
}

export async function getElevenLabsUsage(
  apiKeyOverride?: string,
): Promise<ElevenLabsUsage> {
  const apiKey = getElevenLabsApiKey(apiKeyOverride);

  const response = await fetch(`${ELEVENLABS_BASE_URL}/user/subscription`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "xi-api-key": apiKey,
    },
  });

  if (!response.ok) {
    throw new Error(await parseElevenLabsError(response));
  }

  const data = (await response.json()) as {
    character_count?: number;
    character_limit?: number;
    tier?: string;
    next_character_count_reset_unix?: number | null;
  };

  const characterCount = Number(data.character_count ?? 0);
  const characterLimit = Number(data.character_limit ?? 0);

  return {
    characterCount,
    characterLimit,
    remainingCharacters: Math.max(0, characterLimit - characterCount),
    tier: typeof data.tier === "string" && data.tier.trim() ? data.tier : "free",
    nextResetUnix:
      typeof data.next_character_count_reset_unix === "number"
        ? data.next_character_count_reset_unix
        : null,
  };
}
