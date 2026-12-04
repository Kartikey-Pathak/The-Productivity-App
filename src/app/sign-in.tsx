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

export default function SignInScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSignIn = () => {
    if (!email.trim() || !password) {
      setError("Please fill all required fields.");
      return;
    }
    setError("");
    // TODO: connect auth endpoint and navigate to /ai
  };

  const handleGoogleSignIn = () => {
    // TODO: connect Google OAuth sign-in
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
          onChangeText={setPassword}
          placeholder="••••••••"
          autoCapitalize="none"
          secureTextEntry
        />

        {error ? (
          <Text className="mb-2 text-xs text-rose-400">{error}</Text>
        ) : null}

        <AuthSubmitButton label="Sign In →" onPress={handleSignIn} />
      </View>

      <AuthDivider />

      <AuthGoogleButton onPress={handleGoogleSignIn} />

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
