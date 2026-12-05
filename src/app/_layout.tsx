import "@/lib/polyfills";
import "../../global.css";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

import { useIsSignedIn } from "@/hooks/use-session";

export default function RootLayout() {
  const isSignedIn = useIsSignedIn();

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!isSignedIn}>
          <Stack.Screen name="index" />
          <Stack.Screen name="sign-in" />
          <Stack.Screen name="sign-up" />
        </Stack.Protected>

        <Stack.Protected guard={isSignedIn}>
          <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Screen name="ai" />
      </Stack>
    </>
  );
}
