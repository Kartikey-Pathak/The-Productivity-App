import { Ionicons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import { useIsFocused, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";

const SHAKE_STEPS = [
  [-10, 55],
  [10, 70],
  [-7, 70],
  [7, 70],
  [-3, 60],
  [0, 55],
];

export function AuthModalShell({
  title,
  subtitle,
  hasFocus,
  onClearFocus,
  footer,
  children,
}) {
  const router = useRouter();
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height: screenHeight } = useWindowDimensions();

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [blurVisible, setBlurVisible] = useState(false);

  const [sheetAnim] = useState(() => new Animated.Value(0));
  const [keyboardShift] = useState(() => new Animated.Value(0));
  const [blurAnim] = useState(() => new Animated.Value(0));

  const isTyping = keyboardHeight > 0 || hasFocus;

  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const kbHeight = e?.endCoordinates?.height || 260;
      const targetShift = -Math.min(
        Math.round(kbHeight * 0.42),
        Math.round(screenHeight * 0.14),
      );
      setBlurVisible(true);
      setKeyboardHeight(kbHeight);
      Animated.timing(keyboardShift, {
        toValue: targetShift,
        duration: e?.duration || 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, (e) => {
      setKeyboardHeight(0);
      onClearFocus?.();
      Animated.timing(keyboardShift, {
        toValue: 0,
        duration: e?.duration || 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardShift, onClearFocus, screenHeight]);

  useEffect(() => {
    const anim = Animated.timing(blurAnim, {
      toValue: isTyping ? 1 : 0,
      duration: 240,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished && !isTyping) {
        setBlurVisible(false);
      }
    });
    return () => anim.stop();
  }, [isTyping, blurAnim]);

  useEffect(() => {
    if (!isFocused) return;

    sheetAnim.setValue(0);
    const anim = Animated.timing(sheetAnim, {
      toValue: 1,
      duration: 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();

    return () => anim.stop();
  }, [isFocused, sheetAnim]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/");
    }
  };

  const extraBottom = 220;
  const sheetHeight = Math.round(screenHeight * 0.78) + extraBottom;
  const sheetTranslateY = Animated.add(
    sheetAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [200, 0],
    }),
    keyboardShift,
  );

  return (
    <View className="flex-1 bg-[#171819]">
      {/* Dark Upper Section */}
      <SafeAreaView className="mx-auto w-full max-w-[430px] flex-1 px-5 pt-7">
        <Text className="mb-1.5 text-[28px] font-semibold leading-[34px] tracking-tight text-[#F5F5F3]">
          {title}
        </Text>
        <Text className="text-[15px] leading-[22px] text-[#A6A8A7]">
          {subtitle}
        </Text>
      </SafeAreaView>

      {blurVisible || isTyping ? (
        <Animated.View
          pointerEvents="none"
          style={{ position: "absolute", inset: 0, opacity: blurAnim }}
        >
          <BlurView
            intensity={28}
            tint="dark"
            experimentalBlurMethod="dimezisBlurView"
            style={{ flex: 1 }}
          />
        </Animated.View>
      ) : null}

      {/* Light Form Sheet inside Expo Modal */}
      <Modal
        visible={isFocused}
        transparent
        animationType="none"
        statusBarTranslucent
        onRequestClose={handleBack}
      >
        <View className="flex-1 justify-end">
          <Pressable
            onPress={() => {
              if (isTyping) {
                Keyboard.dismiss();
                onClearFocus?.();
              } else {
                handleBack();
              }
            }}
            accessibilityLabel={isTyping ? "Dismiss keyboard" : "Go back"}
            className="flex-1"
          />

          <Animated.View
            style={{
              opacity: sheetAnim,
              transform: [{ translateY: sheetTranslateY }],
              height: sheetHeight,
              marginBottom: -extraBottom,
              paddingBottom: extraBottom,
            }}
            className="w-full max-w-[430px] self-center overflow-hidden rounded-t-[36px] bg-white"
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: "space-between",
                paddingHorizontal: 20,
                paddingTop: 28,
                paddingBottom:
                  Math.max(insets.bottom, 16) +
                  16 +
                  (keyboardHeight > 0 ? Math.round(keyboardHeight * 0.55) : 0),
              }}
            >
              <View>{children}</View>
              {footer ? <View className="pt-5">{footer}</View> : null}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}

export function AuthSheetField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize = "sentences",
  secureTextEntry = false,
  error = false,
  shakeKey = 0,
  onFocus,
  onBlur,
}) {
  const [hidden, setHidden] = useState(secureTextEntry);
  const [focused, setFocused] = useState(false);
  const [shakeAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!shakeKey) return;

    shakeAnim.setValue(0);
    const animation = Animated.sequence(
      SHAKE_STEPS.map(([toValue, duration]) =>
        Animated.timing(shakeAnim, {
          toValue,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ),
    );
    animation.start();

    return () => animation.stop();
  }, [shakeKey, shakeAnim]);

  const borderClass = error
    ? "border-[#A05E5E]"
    : focused
      ? "border-[#8277C8]"
      : "border-[#E5E5E2]";

  return (
    <View className="mb-4 w-full">
      <Text className="mb-1.5 text-[12px] font-medium tracking-[0.2px] text-[#222321]">
        {label}
      </Text>
      <Animated.View style={{ transform: [{ translateX: shakeAnim }] }}>
        <View
          className={`h-[50px] flex-row items-center rounded-2xl border bg-[#F5F5F3] px-4 ${borderClass}`}
        >
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onFocus={() => {
              setFocused(true);
              onFocus?.();
            }}
            onBlur={() => {
              setFocused(false);
              onBlur?.();
            }}
            placeholder={placeholder}
            placeholderTextColor="#6B6C68"
            keyboardType={keyboardType}
            autoCapitalize={autoCapitalize}
            autoCorrect={false}
            secureTextEntry={secureTextEntry ? hidden : false}
            className="flex-1 text-[15px] text-[#222321]"
          />
          {secureTextEntry ? (
            <Pressable
              onPress={() => setHidden((prev) => !prev)}
              accessibilityLabel={hidden ? "Show password" : "Hide password"}
              hitSlop={8}
              className="ml-2 p-1"
            >
              <Ionicons
                name={hidden ? "eye-outline" : "eye-off-outline"}
                size={19}
                color="#6B6C68"
              />
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}

export function AuthSheetSubmitButton({ label, onPress, loading = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityLabel={label}
      className="mt-1 h-[50px] w-full flex-row items-center justify-center gap-2 rounded-2xl bg-[#171819] active:opacity-90 disabled:opacity-60"
    >
      {loading ? <ActivityIndicator size="small" color="#F5F5F3" /> : null}
      <Text className="text-[12px] font-medium tracking-[0.2px] text-[#F5F5F3]">
        {label}
      </Text>
    </Pressable>
  );
}

export function AuthSheetDivider() {
  return (
    <View className="my-5 flex-row items-center gap-3">
      <View className="h-px flex-1 bg-[#E5E5E2]" />
      <Text className="text-[11px] font-medium uppercase tracking-[0.5px] text-[#6B6C68]">
        OR
      </Text>
      <View className="h-px flex-1 bg-[#E5E5E2]" />
    </View>
  );
}

export function AuthSheetGoogleButton({ onPress, loading = false }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={loading}
      accessibilityLabel="Continue with Google"
      className="h-[50px] w-full flex-row items-center justify-center gap-2.5 rounded-2xl border border-[#E5E5E2] bg-[#F5F5F3] px-4 active:opacity-80 disabled:opacity-60"
    >
      {loading ? (
        <ActivityIndicator size="small" color="#222321" />
      ) : (
        <Ionicons name="logo-google" size={17} color="#222321" />
      )}
      <Text className="text-[12px] font-medium tracking-[0.2px] text-[#222321]">
        {loading ? "Connecting Google..." : "Continue with Google"}
      </Text>
    </Pressable>
  );
}
