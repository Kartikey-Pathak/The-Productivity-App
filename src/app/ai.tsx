import "@/lib/polyfills";
import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { GradientOrb } from "@/components/ui/gradient-orb";
import { useVoiceAgent } from "@/hooks/use-voice-agent";

export default function AiScreen() {
  const {
    status,
    sessionActive,
    error,
    metering,
    toggleSession,
    dismissError,
  } = useVoiceAgent();

  const isBusy = status === "transcribing" || status === "thinking";
  const isSpeaking = status === "speaking";

  // Normalize dBFS (-55..-12) to 0..1 for real-time voice reactivity
  const voiceLevel =
    status === "listening"
      ? Math.max(0, Math.min(1, (metering + 55) / 43))
      : 0;

  const buttonLabel = (() => {
    if (!sessionActive) return "Tap to start talking";
    if (status === "transcribing" || status === "thinking") return "Thinking...";
    if (status === "speaking") return "Speaking · Tap to stop";
    return "Listening · Tap to stop";
  })();

  const orbHue = status === "speaking" ? 135 : isBusy ? 35 : 0;

  return (
    <View className="flex-1 bg-black">
      {/* Full-screen centered shader orb appears once talking starts */}
      {sessionActive && (
        <View className="absolute inset-0">
          <GradientOrb
            config={{
              background: "#000000",
              hue: orbHue,
              rotationSpeed: isSpeaking ? 0.65 : isBusy ? 1.1 : 0.35,
              reactivity: voiceLevel,
              isSpeaking,
            }}
          />
        </View>
      )}

      <SafeAreaView className="flex-1 justify-between" pointerEvents="box-none">
        {/* Optional top error pill */}
        <View className="px-5 pt-3">
          {error && (
            <Pressable
              onPress={dismissError}
              className="flex-row items-center justify-between rounded-full border border-rose-500/40 bg-rose-950/80 px-4 py-2"
            >
              <Text className="flex-1 pr-2 text-xs text-rose-200">{error}</Text>
              <Ionicons name="close" size={14} color="#fecdd3" />
            </Pressable>
          )}
        </View>

        {/* Bottom-center mic button */}
        <View className="items-center pb-10">
          <Pressable
            onPress={toggleSession}
            disabled={isBusy}
            accessibilityLabel={buttonLabel}
            className={`h-16 w-16 items-center justify-center rounded-full border ${
              sessionActive
                ? "border-white/25 bg-white/15 active:bg-white/25"
                : "border-white/30 bg-white active:bg-neutral-200"
            }`}
          >
            {isBusy ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Ionicons
                name={sessionActive ? "stop" : "mic"}
                size={24}
                color={sessionActive ? "#ffffff" : "#000000"}
              />
            )}
          </Pressable>

          <Text className="mt-3 text-sm font-medium text-neutral-300">
            {buttonLabel}
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}
