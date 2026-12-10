import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { GradientOrb } from "@/components/ui/gradient-orb";

export default function WelcomeScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();

  return (
    <View className="flex-1 bg-[#171819]">
      {/* Pre-made GradientOrb directly on dark surface */}
      <View
        className="absolute -inset-x-[15%] top-[10%] z-10 h-[64%]"
        pointerEvents="none"
      >
        <GradientOrb
          paused={!isFocused}
          config={{
            background: "transparent",
            rotationSpeed: 0.45,
          }}
        />
      </View>

      {/* Smooth fade into dark surface behind bottom copy & actions */}
      <View className="absolute inset-0 z-20" pointerEvents="none">
        <LinearGradient
          colors={[
            "rgba(23, 24, 25, 0)",
            "rgba(23, 24, 25, 0.45)",
            "rgba(23, 24, 25, 0.9)",
            "#171819",
          ]}
          locations={[0.42, 0.62, 0.76, 0.88]}
          style={{ position: "absolute", inset: 0 }}
        />
      </View>

      <SafeAreaView className="z-30 mx-auto w-full max-w-[430px] flex-1 justify-between px-5 pb-10 pt-6">
        <Text className="text-center text-[17px] font-medium tracking-tight text-[#F5F5F3]">
          Welcome
        </Text>

        {/* Bottom Headline, Subtitle & Actions */}
        <View className="items-center">
          <Text className="mb-3 text-center text-[28px] font-semibold leading-[34px] tracking-tight text-[#F5F5F3]">
            Your personal assistant.
          </Text>
          <Text className="mb-8 max-w-[280px] text-center text-[15px] leading-[22px] text-[#A6A8A7]">
            A smarter way to think, plan and get things done.
          </Text>

          <View className="w-full gap-3">
            <Pressable
              onPress={() => router.push("./sign-up")}
              accessibilityLabel="Get Started"
              className="w-full items-center justify-center rounded-full bg-white px-5 py-3.5 active:opacity-90"
            >
              <Text className="text-[13px] font-medium tracking-[0.2px] text-[#222321]">
                Get Started
              </Text>
            </Pressable>

            <Pressable
              onPress={() => router.push("./sign-in")}
              accessibilityLabel="I already have an account"
              className="w-full items-center justify-center rounded-full py-3 active:opacity-75"
            >
              <Text className="text-[13px] font-medium tracking-[0.2px] text-[#A6A8A7]">
                I already have an account
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}
