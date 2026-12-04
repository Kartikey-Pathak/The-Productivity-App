import { AGENT_CONFIG } from "@/constants/agent";
import { getServerEnv } from "@/lib/env";

const ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1";

function getElevenLabsApiKey(): string {
  const key = getServerEnv("ELEVEN_LAB", "ELEVENLABS_API_KEY");
  if (!key) {
    throw new Error(
      "Missing ELEVEN_LAB in .env. Set ELEVEN_LAB=your_key and restart the server.",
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
): Promise<Uint8Array> {
  const apiKey = getElevenLabsApiKey();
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
