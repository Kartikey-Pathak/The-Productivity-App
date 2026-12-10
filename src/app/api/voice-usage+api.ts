import { getElevenLabsUsage } from "@/lib/elevenlabs";

export async function GET(request: Request): Promise<Response> {
  try {
    const customKey =
      request.headers.get("x-elevenlabs-key")?.trim() || undefined;
    const usage = await getElevenLabsUsage(customKey);
    return Response.json({
      ...usage,
      usingCustomKey: Boolean(customKey),
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not load ElevenLabs usage.";
    return Response.json({ error: message }, { status: 500 });
  }
}
