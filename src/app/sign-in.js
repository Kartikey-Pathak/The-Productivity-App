import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import {
  AuthDivider,
  AuthField,
  AuthGoogleButton,
  AuthScreenShell,
  AuthSubmitButton,
} from "@/components/ui/auth-glass";
import { useGoogleAuth } from "@/hooks/use-google-auth";
import { loginUser } from "@/lib/auth-client";

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [passwordError, setPasswordError] = useState(false);
  const [passwordShakeKey, setPasswordShakeKey] = useState(0);

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: () => {},
    onError: (msg) => setError(msg),
  });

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
    <AuthScreenShell>
      <Text className="text-2xl font-bold text-white">Welcome Back</Text>
      <Text className="mt-2 text-sm leading-5 text-white/60">
        Sign in to continue your AI voice conversations and workflow.
      </Text>

      <View className="mt-7">
        <AuthField
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />

        <AuthField
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError) setPasswordError(false);
            if (error) setError("");
          }}
          placeholder="••••••••"
          autoCapitalize="none"
          secureTextEntry
          error={passwordError}
          shakeKey={passwordShakeKey}
        />

        {error ? (
          <Text className="mb-2 text-xs text-rose-400">{error}</Text>
        ) : null}

        <AuthSubmitButton
          label={loading ? "Signing in..." : "Sign In →"}
          onPress={handleSignIn}
          loading={loading}
        />
      </View>

      <AuthDivider />

      <AuthGoogleButton onPress={startGoogleAuth} loading={googleLoading} />

      <View className="mt-7 flex-row items-center justify-center gap-1">
        <Text className="text-sm text-white/60">Don&apos;t have an account?</Text>
        <Link href="/sign-up" replace asChild>
          <Pressable hitSlop={8}>
            <Text className="text-sm font-semibold text-cyan-400">Sign Up</Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenShell>
  );
}
