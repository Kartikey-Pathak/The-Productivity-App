import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AuthBackdrop, AuthGlassCard } from "@/components/ui/auth-glass";
import { useSessionUser } from "@/hooks/use-session";

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

export default function HomeScreen() {
  const router = useRouter();
  const user = useSessionUser();
  const greeting = getTimeGreeting();

  return (
    <View className="flex-1 bg-black">
      <AuthBackdrop />

      <SafeAreaView className="z-20 flex-1">
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 24, gap: 16 }}
        >
          <View className="mb-2 pt-2">
            <Text className="text-3xl font-bold tracking-tight text-white">
              {greeting}
            </Text>
            <Text className="mt-1 text-sm text-white/60">
              {user?.username
                ? `Welcome back, ${user.username}`
                : "Ready to boost your productivity"}
            </Text>
          </View>

          <AuthGlassCard>
            <View className="flex-row items-center justify-between">
              <View className="flex-1 pr-4">
                <Text className="text-lg font-semibold text-white">
                  Voice AI Assistant
                </Text>
                <Text className="mt-1 text-sm leading-5 text-white/60">
                  Start a live conversation with your assistant anytime.
                </Text>
              </View>
              <Pressable
                onPress={() => router.push("/ai")}
                accessibilityLabel="Open Voice AI"
                className="h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/15 active:opacity-75"
              >
                <Ionicons name="mic" size={22} color="#38bdf8" />
              </Pressable>
            </View>
          </AuthGlassCard>

          <View className="flex-row gap-3">
            <View className="flex-1 rounded-3xl border border-white/15 bg-black/45 p-5">
              <Ionicons name="checkbox-outline" size={22} color="#38bdf8" />
              <Text className="mt-3 text-base font-semibold text-white">
                To-Do
              </Text>
              <Text className="mt-1 text-xs text-white/60">
                {user?.todos?.length || 0} tasks saved
              </Text>
            </View>

            <View className="flex-1 rounded-3xl border border-white/15 bg-black/45 p-5">
              <Ionicons name="document-text-outline" size={22} color="#a78bfa" />
              <Text className="mt-3 text-base font-semibold text-white">
                My Notes
              </Text>
              <Text className="mt-1 text-xs text-white/60">
                {user?.myNotes?.length || 0} notes saved
              </Text>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}
