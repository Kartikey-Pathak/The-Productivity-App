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
import { signUpUser } from "@/lib/auth-client";

export default function SignUpScreen() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const { startGoogleAuth, googleLoading } = useGoogleAuth({
    onSuccess: () => {},
    onError: (msg) => setError(msg),
  });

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

        <AuthSubmitButton
          label={loading ? "Creating..." : "Sign Up →"}
          onPress={handleSignUp}
          loading={loading}
        />
      </View>

      <AuthDivider />

      <AuthGoogleButton onPress={startGoogleAuth} loading={googleLoading} />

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
