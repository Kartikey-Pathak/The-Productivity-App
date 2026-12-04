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

export default function SignUpScreen() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleSignUp = () => {
    if (!username.trim() || !email.trim() || !password) {
      setError("Please fill all required fields.");
      return;
    }
    setError("");
    // TODO: connect sign-up endpoint and verification flow
  };

  const handleGoogleSignUp = () => {
    // TODO: connect Google OAuth sign-up
  };

  return (
    <AuthScreenShell>
      <Text className="text-2xl font-bold text-white">Welcome User</Text>
      <Text className="mt-2 text-sm leading-5 text-white/60">
        Create your account to get started with AI productivity tools.
      </Text>

      <View className="mt-7">
        <AuthField
          label="Username"
          value={username}
          onChangeText={setUsername}
          placeholder="projectmayhem"
          autoCapitalize="none"
        />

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

        <Text className="mb-3 text-xs text-white/45">
          Note: Your password will be encrypted.
        </Text>

        {error ? (
          <Text className="mb-2 text-xs text-rose-400">{error}</Text>
        ) : null}

        <AuthSubmitButton label="Sign Up →" onPress={handleSignUp} />
      </View>

      <AuthDivider />

      <AuthGoogleButton onPress={handleGoogleSignUp} />

      <View className="mt-7 flex-row items-center justify-center gap-1">
        <Text className="text-sm text-white/60">Already have an account?</Text>
        <Link href="/sign-in" replace asChild>
          <Pressable hitSlop={8}>
            <Text className="text-sm font-semibold text-cyan-400">Sign In</Text>
          </Pressable>
        </Link>
      </View>
    </AuthScreenShell>
  );
}
