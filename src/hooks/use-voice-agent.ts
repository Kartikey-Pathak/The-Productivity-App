import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from "expo-audio";
import * as Speech from "expo-speech";

import {
  AGENT_CONFIG,
  type AgentStatus,
  type ChatMessage,
} from "@/constants/agent";
import {
  requestAssistantReply,
  synthesizeSpeech,
  transcribeAudio,
} from "@/lib/voice-api";

const RECORDING_OPTIONS: RecordingOptions = {
  ...RecordingPresets.HIGH_QUALITY,
  numberOfChannels: 1,
  isMeteringEnabled: true,
  android: {
    ...RecordingPresets.HIGH_QUALITY.android,
    audioSource: "voice_communication",
  },
};

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function ensureAppActive(timeoutMs = 1500): Promise<void> {
  if (Platform.OS === "web" || AppState.currentState === "active") {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      subscription.remove();
      resolve();
    };
    const subscription = AppState.addEventListener("change", (nextState) => {
      if (nextState === "active") finish();
    });
    const timer = setTimeout(finish, timeoutMs);
  });
}

async function applyVoiceAudioMode(
  allowsRecording: boolean,
  interruptionMode: "mixWithOthers" | "doNotMix" = "mixWithOthers",
): Promise<void> {
  await setAudioModeAsync({
    allowsRecording,
    playsInSilentMode: true,
    shouldRouteThroughEarpiece: false,
    interruptionMode,
  });
}

function createMessageId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function useVoiceAgent(options?: {
  onTurnComplete?: (turn: { userText: string; assistantText: string }) => void;
}) {
  const onTurnCompleteRef = useRef(options?.onTurnComplete);
  useEffect(() => {
    onTurnCompleteRef.current = options?.onTurnComplete;
  }, [options?.onTurnComplete]);

  const recorder = useAudioRecorder(RECORDING_OPTIONS);
  const recorderState = useAudioRecorderState(
    recorder,
    AGENT_CONFIG.vad.meterIntervalMs,
  );
  const player = useAudioPlayer(null);

  const [status, setStatus] = useState<AgentStatus>("idle");
  const [sessionActive, setSessionActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesRef = useRef<ChatMessage[]>([]);
  const sessionActiveRef = useRef(sessionActive);
  const statusRef = useRef<AgentStatus>(status);

  const isProcessingTurnRef = useRef(false);
  const speechGenerationRef = useRef(0);
  const activeBlobUrlRef = useRef<string | null>(null);
  const noiseFloorDbRef = useRef(-52);
  const speechVadRef = useRef<{
    heardSpeech: boolean;
    onsetStartMs: number | null;
    speechStartMs: number | null;
    silenceStartMs: number | null;
  }>({
    heardSpeech: false,
    onsetStartMs: null,
    speechStartMs: null,
    silenceStartMs: null,
  });

  useEffect(() => {
    sessionActiveRef.current = sessionActive;
  }, [sessionActive]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const resetVadCounters = useCallback(() => {
    speechVadRef.current = {
      heardSpeech: false,
      onsetStartMs: null,
      speechStartMs: null,
      silenceStartMs: null,
    };
  }, []);

  const revokeActiveBlobUrl = useCallback(() => {
    if (Platform.OS === "web" && activeBlobUrlRef.current) {
      URL.revokeObjectURL(activeBlobUrlRef.current);
      activeBlobUrlRef.current = null;
    }
  }, []);

  const safeStopRecorder = useCallback(async () => {
    if (!recorder.isRecording) return;
    try {
      await recorder.stop();
    } catch {
      // Ignore if recorder is already stopped
    }
  }, [recorder]);

  const stopPlayback = useCallback(async () => {
    try {
      player.pause();
      player.replace(null);
    } catch {
      // Ignore if player has no active source
    }
    revokeActiveBlobUrl();
    await Speech.stop();
  }, [player, revokeActiveBlobUrl]);

  useEffect(() => {
    return () => {
      speechGenerationRef.current += 1;
      void Speech.stop();
      if (Platform.OS === "web" && activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
      if (recorder.isRecording) {
        void recorder.stop().catch(() => {});
      }
    };
  }, [recorder]);

  const beginListening = useCallback(async () => {
    resetVadCounters();
    setError(null);

    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      sessionActiveRef.current = false;
      setSessionActive(false);
      setError("Microphone permission is required to talk.");
      setStatus("idle");
      return;
    }

    await ensureAppActive();
    await stopPlayback();
    await safeStopRecorder();

    const prepare = async (interruptionMode: "mixWithOthers" | "doNotMix") => {
      await applyVoiceAudioMode(true, interruptionMode);
      await recorder.prepareToRecordAsync();
    };

    try {
      await prepare("mixWithOthers");
    } catch {
      // Wait past ExpoAudio's 100ms deferred session deactivation or TTS teardown, then retry once.
      await waitMs(200);
      try {
        await prepare("doNotMix");
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Session activation failed.";
        if (/session activation failed/i.test(message)) {
          throw new Error(
            `${message}. Check that microphone access is granted, no call/Siri/Bluetooth audio session holds the mic, and you are testing on a device with mic input.`,
          );
        }
        throw err;
      }
    }

    recorder.record();
    setStatus("listening");
  }, [recorder, resetVadCounters, safeStopRecorder, stopPlayback]);

  const handleSpeechFinished = useCallback(async () => {
    revokeActiveBlobUrl();

    if (sessionActiveRef.current) {
      try {
        await beginListening();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to resume listening.",
        );
        setSessionActive(false);
        setStatus("idle");
      }
    } else {
      setStatus("idle");
    }
  }, [beginListening, revokeActiveBlobUrl]);

  // Listen to audio playback completion to automatically start listening again
  useEffect(() => {
    const subscription = player.addListener("playbackStatusUpdate", (event) => {
      if (event.didJustFinish && statusRef.current === "speaking") {
        statusRef.current = "idle";
        void handleSpeechFinished();
      }
    });
    return () => subscription.remove();
  }, [handleSpeechFinished, player]);

  const speakText = useCallback(
    async (text: string) => {
      if (!text) return;

      const gen = ++speechGenerationRef.current;

      await stopPlayback();
      await safeStopRecorder();

      // Mic stays off during playback so speaker output cannot interrupt the agent
      await applyVoiceAudioMode(false);

      setStatus("speaking");

      try {
        const audioUri = await synthesizeSpeech(text);
        if (gen !== speechGenerationRef.current) {
          if (Platform.OS === "web") URL.revokeObjectURL(audioUri);
          return;
        }
        if (Platform.OS === "web") {
          activeBlobUrlRef.current = audioUri;
        }
        player.replace(audioUri);
        player.play();
      } catch (speechError) {
        if (gen !== speechGenerationRef.current) return;
        console.warn(
          "[Voice TTS] ElevenLabs failed, falling back to device speech:",
          speechError instanceof Error ? speechError.message : speechError,
        );
        Speech.speak(text, {
          language: AGENT_CONFIG.speech.language,
          pitch: AGENT_CONFIG.speech.pitch,
          rate: AGENT_CONFIG.speech.rate,
          onDone: () => {
            if (gen !== speechGenerationRef.current) return;
            void handleSpeechFinished();
          },
          onStopped: () => {
            if (gen !== speechGenerationRef.current) return;
            setStatus("idle");
          },
          onError: () => {
            if (gen !== speechGenerationRef.current) return;
            setStatus("idle");
          },
        });
      }
    },
    [handleSpeechFinished, player, safeStopRecorder, stopPlayback],
  );

  const processTranscript = useCallback(
    async (transcript: string) => {
      const userMessage: ChatMessage = {
        id: createMessageId(),
        role: "user",
        content: transcript,
      };

      const nextMessages = [
        ...messagesRef.current,
        userMessage,
      ].slice(-AGENT_CONFIG.maxHistoryMessages);
      messagesRef.current = nextMessages;

      setStatus("thinking");
      setError(null);

      try {
        const reply = await requestAssistantReply(nextMessages);
        if (!reply) {
          throw new Error("Assistant returned an empty response.");
        }

        const assistantMessage: ChatMessage = {
          id: createMessageId(),
          role: "assistant",
          content: reply,
        };
        messagesRef.current = [
          ...messagesRef.current,
          assistantMessage,
        ].slice(-AGENT_CONFIG.maxHistoryMessages);

        onTurnCompleteRef.current?.({
          userText: transcript,
          assistantText: reply,
        });

        await speakText(reply);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to get response.",
        );
        setSessionActive(false);
        setStatus("idle");
      }
    },
    [speakText],
  );

  const finishListeningTurn = useCallback(async () => {
    if (isProcessingTurnRef.current) return;
    isProcessingTurnRef.current = true;
    setStatus("transcribing");
    setError(null);

    try {
      await safeStopRecorder();
      await applyVoiceAudioMode(false);

      const uri = recorder.uri;
      if (!uri) {
        throw new Error("No audio was recorded.");
      }

      const transcript = await transcribeAudio(uri);
      if (!transcript) {
        if (sessionActiveRef.current) {
          await beginListening();
        } else {
          setStatus("idle");
        }
        return;
      }

      await processTranscript(transcript);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Audio transcription failed.",
      );
      setSessionActive(false);
      setStatus("idle");
    } finally {
      isProcessingTurnRef.current = false;
    }
  }, [beginListening, processTranscript, recorder, safeStopRecorder]);

  // Adaptive VAD while listening: calibrates to room noise and auto-sends on pause
  useEffect(() => {
    if (!sessionActive || status !== "listening" || !recorderState.isRecording) {
      return;
    }
    if (typeof recorderState.metering !== "number") return;
    if (isProcessingTurnRef.current) return;

    const level = recorderState.metering;
    const now = Date.now();
    const {
      minSpeechThresholdDb,
      speechMarginDb,
      speechOnsetMs,
      silenceMs,
      maxUtteranceMs,
    } = AGENT_CONFIG.vad;

    const speechThreshold = Math.min(
      -18,
      Math.max(minSpeechThresholdDb, noiseFloorDbRef.current + speechMarginDb),
    );

    const vad = speechVadRef.current;

    if (!vad.heardSpeech) {
      if (level >= speechThreshold) {
        vad.onsetStartMs ??= now;
        if (now - vad.onsetStartMs >= speechOnsetMs) {
          vad.heardSpeech = true;
          vad.speechStartMs = vad.onsetStartMs;
          vad.silenceStartMs = null;
        }
      } else {
        vad.onsetStartMs = null;
        if (level > -100) {
          noiseFloorDbRef.current = Math.min(
            -26,
            noiseFloorDbRef.current * 0.85 + level * 0.15,
          );
        }
      }
      return;
    }

    if (level >= speechThreshold) {
      vad.silenceStartMs = null;
    } else {
      vad.silenceStartMs ??= now;
      if (now - vad.silenceStartMs >= silenceMs) {
        void finishListeningTurn();
        return;
      }
    }

    if (vad.speechStartMs && now - vad.speechStartMs >= maxUtteranceMs) {
      void finishListeningTurn();
    }
  }, [
    finishListeningTurn,
    recorderState.isRecording,
    recorderState.metering,
    sessionActive,
    status,
  ]);

  const stopSession = useCallback(async () => {
    speechGenerationRef.current += 1;
    sessionActiveRef.current = false;
    setSessionActive(false);
    resetVadCounters();
    await stopPlayback();
    await safeStopRecorder();
    await applyVoiceAudioMode(false);
    setStatus("idle");
  }, [resetVadCounters, safeStopRecorder, stopPlayback]);

  // Tap mic button: start session when idle, or stop when active
  const toggleSession = useCallback(async () => {
    if (status === "transcribing" || status === "thinking") return;

    if (sessionActive || status !== "idle") {
      await stopSession();
      return;
    }

    sessionActiveRef.current = true;
    setSessionActive(true);
    try {
      await beginListening();
    } catch (err) {
      setSessionActive(false);
      setError(
        err instanceof Error ? err.message : "Failed to start voice session.",
      );
      setStatus("idle");
    }
  }, [beginListening, sessionActive, status, stopSession]);

  return {
    status,
    sessionActive,
    error,
    metering: recorderState.metering ?? -160,
    toggleSession,
    dismissError: () => setError(null),
  };
}
