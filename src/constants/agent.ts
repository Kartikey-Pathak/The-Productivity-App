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
