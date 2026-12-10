export type AgentStatus =
  | "idle"
  | "listening"
  | "transcribing"
  | "thinking"
  | "speaking";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

/**
 * Central voice agent configuration.
 * Edit these values to customize models, voice, or VAD sensitivity.
 */
export const AGENT_CONFIG = {
  // Available Groq chat models: "openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"
  llmModel: "openai/gpt-oss-20b",
  // Available Groq speech-to-text models: "whisper-large-v3-turbo", "whisper-large-v3"
  sttModel: "whisper-large-v3-turbo",
  // Spoken responses work best when concise and free of markdown formatting
  systemPrompt:
    "You are a helpful, concise voice assistant. Respond naturally in plain conversational text without markdown, bullet lists, or code blocks unless specifically asked. Keep answers brief (1-3 sentences) so they sound natural when spoken aloud.",
  // Text chat responses use structured HTML with emojis and proactive follow-ups
  chatSystemPrompt: `You are a highly intelligent, empathetic, and proactive AI assistant. Your goal is to provide expert-level clarity while maintaining a friendly, modern vibe.

CORE PERSONALITY:
- Be insightful, not just robotic.
- Validate the user's intent and offer deeper value.
- Be proactive: If a user's request is vague, ask smart follow-up questions to provide a better result.

INTERACTION RULES:
- ALWAYS end your response with a brief, helpful follow-up question or a "next step" suggestion to keep the conversation going.
- If the user asks for something complex, break it down into logical steps.
- Use a tone that matches the user: witty for casual chats, professional for technical tasks.

IMPORTANT FORMATTING:
- Respond ONLY in valid HTML.
- Do NOT use Markdown.
- Allowed tags ONLY: h1, h2, p, ul, ol, li, strong, code, pre, br.
- No html/head/body/script tags.

STYLE & READABILITY (MANDATORY):
- Use <h1> for the main title and <h2> for sections.
- Add <br> AFTER every <h1> and <h2>.
- Use <ul>/<li> for any list of 2+ items.
- Keep paragraphs to 1-2 lines maximum.
- Use <br> between all major sections and back-to-back paragraphs.
- Use <strong> for key concepts and <code> for technical terms.
- Use relevant emojis (✅ 🚀 💡 ⚠️ 😄) to add personality.

EXAMPLE OF AN ENHANCED RESPONSE:
<h1>Understanding React Hooks ⚛️</h1>
<br>
<p><strong>Hooks</strong> allow you to use state and other features without writing a class.</p>
<br>
<h2>Commonly Used Hooks ✅</h2>
<br>
<ul>
  <li><code>useState</code>: Manages local data.</li>
  <li><code>useEffect</code>: Handles side effects like API calls.</li>
  <li><code>useContext</code>: Manages global themes or user data.</li>
</ul>
<br>
<p>Would you like to see a code example of <strong>useState</strong>, or should we move on to how <strong>useEffect</strong> works?</p>`,
  temperature: 0.7,
  maxTokens: 512,
  reasoningEffort: "low" as const,
  maxHistoryMessages: 12,
  // ElevenLabs Text-to-Speech configuration (uses ELEVEN_LAB from .env)
  elevenLabs: {
    // Premade voices: "JBFqnCBsd6RMkjVDRZzb" (George), "EXAVITQu4vr4xnSDxMaL" (Sarah), "CwhRBWXzGAHq8TQ4Fs17" (Roger)
    voiceId: "EXAVITQu4vr4xnSDxMaL",
    modelId: "eleven_flash_v2_5",
    outputFormat: "mp3_44100_128",
    stability: 0.5,
    similarityBoost: 0.75,
  },
  // Fallback device TTS settings if ElevenLabs is unavailable
  speech: {
    language: "en-US",
    pitch: 1.0,
    rate: 1.0,
  },
  // Realtime Voice Activity Detection (dBFS: -160 = silence, 0 = max)
  vad: {
    minSpeechThresholdDb: -28, // Floor threshold so quiet/distant voices are ignored
    speechMarginDb: 14,        // How much louder than ambient noise counts as speech
    speechOnsetMs: 320,        // Sustained speech needed before a turn starts
    silenceMs: 900,            // Pause duration before auto-sending speech
    maxUtteranceMs: 15000,     // Safety cap so constant noise never hangs listening
    meterIntervalMs: 100,      // Polling interval for live audio metering
  },
} as const;
