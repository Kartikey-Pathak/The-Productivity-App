import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthBackdrop, AuthGlassCard } from "@/components/ui/auth-glass";
import { useSessionUser } from "@/hooks/use-session";
import { logoutUser } from "@/lib/auth-client";

export default function SettingsScreen() {
  const user = useSessionUser();

  const handleLogout = async () => {
    await logoutUser();
  };

  return (
    <View className="flex-1 bg-black">
      <AuthBackdrop />

      <SafeAreaView className="z-20 flex-1">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 24, gap: 16 }}
        >
          <View className="mb-2 pt-2">
            <Text className="text-3xl font-bold tracking-tight text-white">
              Settings
            </Text>
            <Text className="mt-1 text-sm text-white/60">
              Account and preferences
            </Text>
          </View>

          <AuthGlassCard>
            <Text className="text-xs uppercase tracking-wider text-white/45">
              Account
            </Text>
            <Text className="mt-2 text-lg font-semibold text-white">
              {user?.username || "User"}
            </Text>
            <Text className="mt-1 text-sm text-white/60">
              {user?.email || "Signed in"}
            </Text>
          </AuthGlassCard>

          <AuthGlassCard>
            <Text className="text-xs uppercase tracking-wider text-white/45">
              Voice Limit
            </Text>
            <Text className="mt-2 text-base font-medium text-white">
              {user?.voiceRateLimit?.dailyLimitSeconds
                ? `${user.voiceRateLimit.usedSecondsToday || 0}s / ${user.voiceRateLimit.dailyLimitSeconds}s`
                : "No limit configured yet"}
            </Text>
          </AuthGlassCard>

          <Pressable
            onPress={handleLogout}
            accessibilityLabel="Log Out"
            className="mt-2 h-12 w-full items-center justify-center rounded-full border border-rose-400/30 bg-rose-500/15 active:opacity-75"
          >
            <Text className="text-sm font-semibold text-rose-300">Log Out</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
