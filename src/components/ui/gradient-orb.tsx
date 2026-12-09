import { Canvas } from "@react-three/fiber";
import { useIsFocused } from "expo-router";
import { View } from "react-native";

import {
  GradientScene,
  useGradientOrbConfig,
  type GradientOrbConfig,
} from "./gradient-orb-scene";

export type { GradientOrbConfig };

export function GradientOrb({
  config: configOverrides,
  className = "",
  paused = false,
}: {
  config?: GradientOrbConfig;
  className?: string;
  paused?: boolean;
}) {
  const isFocused = useIsFocused();
  const config = useGradientOrbConfig(configOverrides);
  const isTransparent = config.background === "transparent";
  const isPaused = paused || !isFocused;

  return (
    <View
      className={`h-full w-full ${className}`}
      style={{ backgroundColor: isTransparent ? "transparent" : config.background }}
    >
      <Canvas
        dpr={[1, 1.5]}
        frameloop={isPaused ? "never" : "always"}
        gl={{
          antialias: false,
          alpha: isTransparent,
          powerPreference: "high-performance",
        }}
      >
        {!isTransparent && (
          <color attach="background" args={[config.background]} />
        )}
        <GradientScene config={config} />
      </Canvas>
    </View>
  );
}

export default GradientOrb;

