import { transcribeAudioWithGroq } from "@/lib/groq";

interface ServerFormData {
  get(name: string): Blob | string | null;
}

interface JsonTranscribeBody {
  audioBase64?: string;
  fileName?: string;
  mimeType?: string;
  language?: string;
}

function base64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function POST(request: Request): Promise<Response> {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    let audioBlob: Blob;
    let fileName = "recording.m4a";
    let language: string | undefined;

    if (contentType.includes("application/json")) {
      const body = (await request.json()) as JsonTranscribeBody;
      if (!body.audioBase64) {
        return Response.json(
          { error: "Audio payload is required." },
          { status: 400 },
        );
      }

      const bytes = base64ToUint8Array(body.audioBase64);
      audioBlob = new Blob([bytes], {
        type: body.mimeType || "audio/m4a",
      });
      if (body.fileName?.trim()) {
        fileName = body.fileName.trim();
      }
      if (body.language?.trim()) {
        language = body.language.trim();
      }
    } else {
      const formData = (await request.formData()) as unknown as ServerFormData;
      const file = formData.get("file");

      if (!file || !(file instanceof Blob)) {
        return Response.json(
          { error: "Audio file is required." },
          { status: 400 },
        );
      }

      const languageField = formData.get("language");
      language =
        typeof languageField === "string" && languageField.trim()
          ? languageField.trim()
          : undefined;

      fileName =
        "name" in file && typeof file.name === "string" && file.name
          ? file.name
          : "recording.m4a";
      audioBlob = file;
    }

    const customGroqKey = request.headers.get("x-groq-key")?.trim() || undefined;
    const text = await transcribeAudioWithGroq(
      audioBlob,
      fileName,
      language,
      customGroqKey,
    );
    return Response.json({ text });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Transcription failed.";
    return Response.json({ error: message }, { status: 500 });
  }
}
