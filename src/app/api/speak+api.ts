import { synthesizeSpeechWithElevenLabs } from "@/lib/elevenlabs";

interface SpeakRequestBody {
  text?: string;
  voiceId?: string;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = (await request.json()) as SpeakRequestBody;
    const text = typeof body.text === "string" ? body.text.trim() : "";

    if (!text) {
      return Response.json({ error: "Text is required." }, { status: 400 });
    }

    const voiceId =
      typeof body.voiceId === "string" && body.voiceId.trim()
        ? body.voiceId.trim()
        : undefined;

    const customKey = request.headers.get("x-elevenlabs-key")?.trim() || undefined;
    const audioBytes = await synthesizeSpeechWithElevenLabs(
      text,
      voiceId,
      customKey,
    );
    const audioBase64 = uint8ArrayToBase64(audioBytes);

    return Response.json({
      audioBase64,
      mimeType: "audio/mpeg",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Speech synthesis failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
