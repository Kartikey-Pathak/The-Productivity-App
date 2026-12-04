import { BlurView } from "expo-blur";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import heroIconBlue from "@/assets/images/hero-icon-blue.png";
import heroIconChrome from "@/assets/images/hero-icon-chrome.png";
import heroIconGlass from "@/assets/images/hero-icon-glass.png";
import heroIconPurple from "@/assets/images/hero-icon-purple.png";
import { GradientOrb } from "@/components/ui/gradient-orb";

export default function WelcomeScreen() {
  const router = useRouter();
  const [shift] = useState(() => new Animated.Value(0));
  const [float] = useState(() => new Animated.Value(0));

  // Fast-moving dark blue, light blue, purple, and black gradient
  useEffect(() => {
    const gradientLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(shift, {
          toValue: 1,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(shift, {
          toValue: 0,
          duration: 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    const iconLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(float, {
          toValue: 1,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(float, {
          toValue: 0,
          duration: 2800,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    gradientLoop.start();
    iconLoop.start();
    return () => {
      gradientLoop.stop();
      iconLoop.stop();
    };
  }, [shift, float]);

  const driftX = shift.interpolate({
    inputRange: [0, 1],
    outputRange: [-64, 64],
  });

  const driftY = shift.interpolate({
    inputRange: [0, 1],
    outputRange: [-40, 40],
  });

  const scale = shift.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  const floatUp = float.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  const floatDown = float.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 7],
  });

  const handleSignIn = () => {
    router.push("/sign-in");
  };

  const handleSignUp = () => {
    router.push("/sign-up");
  };

  return (
    <View className="flex-1 bg-black">
      {/* z-0: Fast-moving dark blue, light blue, purple, and black backdrop */}
      <View className="absolute inset-0 z-0 overflow-hidden" pointerEvents="none">
        <Animated.View
          style={{
            position: "absolute",
            inset: -96,
            transform: [
              { translateX: driftX },
              { translateY: driftY },
              { scale },
            ],
          }}
        >
          <LinearGradient
            colors={["#172554", "#38bdf8", "#1e3a8a", "#6d28d9", "#000000"]}
            locations={[0, 0.24, 0.48, 0.72, 0.94]}
            start={{ x: 0.0, y: 0.0 }}
            end={{ x: 1.0, y: 1.0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>

        <Animated.View
          style={{
            position: "absolute",
            inset: -96,
            opacity: shift,
            transform: [
              { translateX: Animated.multiply(driftX, -1) },
              { translateY: Animated.multiply(driftY, -1) },
              { scale },
            ],
          }}
        >
          <LinearGradient
            colors={["#6d28d9", "#1e3a8a", "#60a5fa", "#3b0764", "#000000"]}
            locations={[0, 0.26, 0.5, 0.74, 0.94]}
            start={{ x: 1.0, y: 0.0 }}
            end={{ x: 0.0, y: 1.0 }}
            style={{ flex: 1 }}
          />
        </Animated.View>
      </View>

      {/* z-10: Darkish blurry overlay over the gradient, behind orbiz and icons */}
      <View className="absolute inset-0 z-10 bg-black/25" pointerEvents="none">
        <BlurView
          intensity={60}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={{ position: "absolute", inset: 0 }}
        />
      </View>

      {/* z-20: Larger transparent 3D GradientOrb */}
      <View
        className="absolute -inset-x-[15%] top-[28%] z-20 h-[64%]"
        pointerEvents="none"
      >
        <GradientOrb
          config={{
            background: "transparent",
            rotationSpeed: 0.45,
          }}
        />
      </View>

      {/* z-30: Black fade overlay on top of orbiz blending into the bottom */}
      <View className="absolute inset-0 z-30" pointerEvents="none">
        <LinearGradient
          colors={[
            "rgba(0, 0, 0, 0)",
            "rgba(0, 0, 0, 0.35)",
            "rgba(0, 0, 0, 0.84)",
            "#000000",
          ]}
          locations={[0.28, 0.54, 0.75, 0.9]}
          style={{ position: "absolute", inset: 0 }}
        />
      </View>

      {/* z-40: Floating 3D glass & chrome hero icons */}
      <View
        className="absolute inset-x-0 top-0 z-40 h-[52%] items-center"
        pointerEvents="none"
      >
        <View className="relative h-full w-full max-w-[430px]">
          <Animated.View
            style={{
              position: "absolute",
              top: "14%",
              left: "7%",
              width: 90,
              height: 90,
              transform: [{ translateY: floatUp }],
            }}
          >
            <Image
              source={heroIconBlue}
              contentFit="contain"
              style={{ width: "100%", height: "100%" }}
            />
          </Animated.View>

          <Animated.View
            style={{
              position: "absolute",
              top: "8%",
              right: "7%",
              width: 106,
              height: 106,
              transform: [{ translateY: floatDown }],
            }}
          >
            <Image
              source={heroIconPurple}
              contentFit="contain"
              style={{ width: "100%", height: "100%" }}
            />
          </Animated.View>

          <Animated.View
            style={{
              position: "absolute",
              top: "33%",
              left: "20%",
              width: 144,
              height: 144,
              transform: [{ translateY: floatDown }],
            }}
          >
            <Image
              source={heroIconGlass}
              contentFit="contain"
              style={{ width: "100%", height: "100%" }}
            />
          </Animated.View>

          <Animated.View
            style={{
              position: "absolute",
              top: "54%",
              right: "4%",
              width: 108,
              height: 96,
              transform: [{ translateY: floatUp }],
            }}
          >
            <Image
              source={heroIconChrome}
              contentFit="contain"
              style={{ width: "100%", height: "100%" }}
            />
          </Animated.View>
        </View>
      </View>

      {/* z-50: Foreground heading, subheading & equal-height auth buttons */}
      <SafeAreaView className="z-50 flex-1 justify-end px-6 pb-8">
        <View className="mb-7 items-center px-2">
          <Text className="text-center text-3xl font-bold leading-9 tracking-tight text-white">
            Next Generation AI For Productivity
          </Text>
          <Text className="mt-3 text-center text-sm leading-5 text-white/60">
            Experience smarter voice conversations, instant answers, and
            seamless productivity in one app.
          </Text>
        </View>

        <View className="gap-3">
          <Pressable
            onPress={handleSignIn}
            accessibilityLabel="Sign In"
            className="h-14 w-full overflow-hidden rounded-full active:opacity-90"
          >
            <LinearGradient
              colors={["#9d7cff", "#3b5bff", "#6be8f9"]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text className="text-base font-semibold text-white">
                Sign In
              </Text>
            </LinearGradient>
          </Pressable>

          <Pressable
            onPress={handleSignUp}
            accessibilityLabel="Sign Up"
            className="h-14 w-full items-center justify-center rounded-full border border-white/10 bg-white/10 active:bg-white/15"
          >
            <Text className="text-base font-semibold text-white">Sign Up</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}
