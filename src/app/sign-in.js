import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  AuthModalShell,
  AuthSheetDivider,
  AuthSheetField,
  AuthSheetGoogleButton,
  AuthSheetSubmitButton,
} from "@/components/ui/auth-sheet";
import { useGoogleAuth } from "@/hooks/use-google-auth";
import { loginUser } from "@/lib/auth-client";

export default function SignInScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [passwordShakeKey, setPasswordShakeKey] = useState(0);

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: () => {},
    onError: (msg) => setError(msg),
  });

  const handleClearFocus = useCallback(() => setFocusedField(null), []);

  const handleSignIn = async () => {
    if (!email.trim() || !password) {
      setError("Please fill all required fields.");
      return;
    }

    try {
      setError("");
      setPasswordError(false);
      setLoading(true);
      await loginUser({ email: email.trim(), password });
    } catch (err) {
      setError(err?.message || "Invalid email or password.");
      if (err?.status === 401) {
        setPasswordError(true);
        setPasswordShakeKey((prev) => prev + 1);
        setPassword("");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthModalShell
      title="Welcome back."
      subtitle="Pick up right where you left off."
      hasFocus={focusedField !== null}
      onClearFocus={handleClearFocus}
      footer={
        <View className="flex-row items-center justify-center gap-1">
          <Text className="text-[13px] text-[#6B6C68]">
            Don&apos;t have an account?
          </Text>
          <Pressable onPress={() => router.replace("/sign-up")} hitSlop={8}>
            <Text className="text-[12px] font-medium text-[#222321] underline">
              Create an account
            </Text>
          </Pressable>
        </View>
      }
    >
      <AuthSheetField
        label="Email"
        value={email}
        onChangeText={setEmail}
        onFocus={() => setFocusedField("email")}
        onBlur={() =>
          setFocusedField((prev) => (prev === "email" ? null : prev))
        }
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
      />

      <AuthSheetField
        label="Password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          if (passwordError) setPasswordError(false);
          if (error) setError("");
        }}
        onFocus={() => setFocusedField("password")}
        onBlur={() =>
          setFocusedField((prev) => (prev === "password" ? null : prev))
        }
        placeholder="Enter your password"
        autoCapitalize="none"
        secureTextEntry
        error={passwordError}
        shakeKey={passwordShakeKey}
      />

      {error ? (
        <Text className="mb-3 text-[12px] text-[#A05E5E]">{error}</Text>
      ) : null}

      <AuthSheetSubmitButton
        label={loading ? "Signing in..." : "Sign In"}
        onPress={handleSignIn}
        loading={loading}
      />

      <AuthSheetDivider />

      <AuthSheetGoogleButton
        onPress={startGoogleAuth}
        loading={googleLoading}
      />
    </AuthModalShell>
  );
}
