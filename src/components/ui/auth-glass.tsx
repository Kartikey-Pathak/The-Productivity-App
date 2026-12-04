import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { ReactNode, useEffect, useState } from "react";
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  KeyboardTypeOptions,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export function AuthBackdrop() {
  const [shift] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const loop = Animated.loop(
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
    loop.start();
    return () => loop.stop();
  }, [shift]);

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

  return (
    <>
      {/* z-0: Fast-moving dark blue, light blue, purple, and black gradient */}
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

      {/* z-10: Dark blurry glass veil over the moving gradient */}
      <View className="absolute inset-0 z-10" pointerEvents="none">
        <BlurView
          intensity={36}
          tint="dark"
          experimentalBlurMethod="dimezisBlurView"
          style={{ position: "absolute", inset: 0 }}
        />
        <LinearGradient
          colors={[
            "rgba(0, 0, 0, 0.3)",
            "rgba(0, 0, 0, 0.48)",
            "rgba(0, 0, 0, 0.82)",
            "#000000",
          ]}
          locations={[0, 0.46, 0.72, 0.92]}
          style={{ position: "absolute", inset: 0 }}
        />
      </View>
    </>
  );
}

export function AuthGlassCard({ children }: { children: ReactNode }) {
  return (
    <View className="w-full max-w-md self-center overflow-hidden rounded-3xl border border-white/15">
      <BlurView
        intensity={55}
        tint="dark"
        experimentalBlurMethod="dimezisBlurView"
        style={{ backgroundColor: "rgba(0, 0, 0, 0.45)", padding: 24 }}
      >
        {children}
      </BlurView>
    </View>
  );
}

function BackButton({ onPress }: { onPress: () => void }) {
  if (Platform.OS === "ios") {
    const symbol = (
      <SymbolView
        name="chevron.backward"
        size={18}
        weight="semibold"
        tintColor="#ffffff"
      />
    );

    return (
      <Pressable
        onPress={onPress}
        accessibilityLabel="Back"
        hitSlop={8}
        className="h-11 w-11 overflow-hidden rounded-full active:opacity-75"
      >
        {isLiquidGlassAvailable() ? (
          <GlassView
            glassEffectStyle="regular"
            colorScheme="dark"
            isInteractive
            style={{
              flex: 1,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {symbol}
          </GlassView>
        ) : (
          <BlurView
            intensity={50}
            tint="dark"
            style={{
              flex: 1,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.2)",
              backgroundColor: "rgba(255, 255, 255, 0.08)",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {symbol}
          </BlurView>
        )}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Back"
      hitSlop={8}
      className="h-10 w-10 items-center justify-center rounded-full active:opacity-70"
    >
      <Ionicons name="arrow-back" size={24} color="#ffffff" />
    </Pressable>
  );
}

export function AuthScreenShell({ children }: { children: ReactNode }) {
  const router = useRouter();

  return (
    <View className="flex-1 bg-black">
      <AuthBackdrop />

      <SafeAreaView className="z-20 flex-1">
        <View className="px-5 pt-2">
          <BackButton
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
          />
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          className="flex-1"
        >
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingHorizontal: 20,
              paddingVertical: 24,
            }}
            keyboardShouldPersistTaps="handled"
          >
            <AuthGlassCard>{children}</AuthGlassCard>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

export function AuthField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = "sentences",
  secureTextEntry = false,
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: "none" | "sentences" | "words" | "characters";
  secureTextEntry?: boolean;
}) {
  const [hidden, setHidden] = useState(secureTextEntry);

  return (
    <View className="mb-4 w-full">
      <Text className="mb-2 text-sm font-medium text-white">{label}</Text>
      <View className="h-12 flex-row items-center rounded-xl border border-white/15 bg-black/40 px-4">
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="rgba(255, 255, 255, 0.38)"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={secureTextEntry ? hidden : false}
          className="flex-1 text-sm text-white"
        />
        {secureTextEntry ? (
          <Pressable
            onPress={() => setHidden((prev) => !prev)}
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
            hitSlop={8}
            className="ml-2"
          >
            <Ionicons
              name={hidden ? "eye-outline" : "eye-off-outline"}
              size={18}
              color="rgba(255, 255, 255, 0.55)"
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function AuthSubmitButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className="mt-4 h-12 w-full items-center justify-center overflow-hidden rounded-xl border border-white/15 bg-black/60 active:opacity-75"
    >
      <Text className="text-sm font-semibold text-white">{label}</Text>
      <LinearGradient
        colors={["transparent", "#06b6d4", "#6366f1", "transparent"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: 1 }}
      />
    </Pressable>
  );
}

export function AuthDivider() {
  return (
    <LinearGradient
      colors={["transparent", "rgba(255, 255, 255, 0.22)", "transparent"]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={{ height: 1, width: "100%", marginVertical: 20 }}
    />
  );
}

export function AuthGoogleButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Continue with Google"
      className="h-12 w-full flex-row items-center justify-center gap-3 rounded-full border border-white/15 bg-white/10 px-4 active:bg-white/15"
    >
      <Ionicons name="logo-google" size={18} color="#e5e5e5" />
      <Text className="text-sm font-medium text-neutral-200">
        Continue with Google
      </Text>
    </Pressable>
  );
}
