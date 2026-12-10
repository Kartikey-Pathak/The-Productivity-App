import { getGroqUsage } from "@/lib/groq";

export async function GET(request: Request): Promise<Response> {
  try {
    const customKey = request.headers.get("x-groq-key")?.trim() || undefined;
    const usage = await getGroqUsage(customKey);
    return Response.json({
      ...usage,
      usingCustomKey: Boolean(customKey),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load Groq usage.";
    return Response.json({ error: message }, { status: 500 });
  }
}
