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
import { signUpUser } from "@/lib/auth-client";

export default function SignUpScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusedField, setFocusedField] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: () => {},
    onError: (msg) => setError(msg),
  });

  const handleClearFocus = useCallback(() => setFocusedField(null), []);

  const handleSignUp = async () => {
    if (!username.trim() || !email.trim() || !password) {
      setError("Please fill all required fields.");
      return;
    }

    try {
      setError("");
      setLoading(true);
      await signUpUser({
        username: username.trim(),
        email: email.trim(),
        password,
      });
    } catch (err) {
      setError(err?.message || "Could not create account.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthModalShell
      title="Create your account."
      subtitle="Your personal workspace starts here."
      hasFocus={focusedField !== null}
      onClearFocus={handleClearFocus}
      footer={
        <View className="flex-row items-center justify-center gap-1">
          <Text className="text-[13px] text-[#6B6C68]">
            Already have an account?
          </Text>
          <Pressable onPress={() => router.replace("/sign-in")} hitSlop={8}>
            <Text className="text-[12px] font-medium text-[#222321] underline">
              Sign In
            </Text>
          </Pressable>
        </View>
      }
    >
      <AuthSheetField
        label="Username"
        value={username}
        onChangeText={setUsername}
        onFocus={() => setFocusedField("username")}
        onBlur={() =>
          setFocusedField((prev) => (prev === "username" ? null : prev))
        }
        placeholder="projectmayhem"
        autoCapitalize="none"
      />

      <AuthSheetField
        label="Email Address"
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
        onChangeText={setPassword}
        onFocus={() => setFocusedField("password")}
        onBlur={() =>
          setFocusedField((prev) => (prev === "password" ? null : prev))
        }
        placeholder="At least 6 characters"
        autoCapitalize="none"
        secureTextEntry
      />

      <Text className="mb-3 text-[12px] text-[#6B6C68]">
        Note: Your password will be encrypted.
      </Text>

      {error ? (
        <Text className="mb-3 text-[12px] text-[#A05E5E]">{error}</Text>
      ) : null}

      <AuthSheetSubmitButton
        label={loading ? "Creating..." : "Create Account"}
        onPress={handleSignUp}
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
