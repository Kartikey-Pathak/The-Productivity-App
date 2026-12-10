import { Canvas } from "@react-three/fiber";
import { useIsFocused } from "expo-router";
import { memo, type MutableRefObject, useEffect, useMemo, useRef, useState } from "react";
import { AppState, PixelRatio, View } from "react-native";

import {
  GradientScene,
  useGradientOrbConfig,
  type GradientOrbConfig,
} from "./gradient-orb-scene";

export type { GradientOrbConfig };

const OrbCanvas = memo(function OrbCanvas({
  configRef,
  background,
  paused,
}: {
  configRef: MutableRefObject<Required<GradientOrbConfig>>;
  background: string;
  paused: boolean;
}) {
  const isTransparent = background === "transparent";
  const glOptions = useMemo(
    () => ({
      antialias: false,
      depth: false,
      stencil: false,
      alpha: isTransparent,
      powerPreference: "high-performance" as const,
      preserveDrawingBuffer: false,
    }),
    [isTransparent],
  );

  return (
    <Canvas
      flat
      frameloop={paused ? "never" : "always"}
      gl={glOptions}
    >
      {!isTransparent && <color attach="background" args={[background]} />}
      <GradientScene configRef={configRef} />
    </Canvas>
  );
});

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
  const [isForeground, setIsForeground] = useState(
    () => AppState.currentState !== "background",
  );

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextState) => {
      setIsForeground(nextState !== "background");
    });
    return () => subscription.remove();
  }, []);

  const config = useGradientOrbConfig(configOverrides);
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const isTransparent = config.background === "transparent";
  const isPaused = paused || !isFocused || !isForeground;

  // Cap effective native framebuffer DPR around ~1.25-1.5x so high-DPI phones don't thermal-throttle
  const renderScale = useMemo(
    () => Math.min(2, Math.max(1, PixelRatio.get() / 1.25)),
    [],
  );

  return (
    <View
      pointerEvents="none"
      className={`h-full w-full items-center justify-center overflow-hidden ${className}`}
      style={{ backgroundColor: isTransparent ? "transparent" : config.background }}
    >
      <View
        style={
          renderScale > 1
            ? {
                width: `${100 / renderScale}%`,
                height: `${100 / renderScale}%`,
                transform: [{ scale: renderScale }],
              }
            : { width: "100%", height: "100%" }
        }
      >
        <OrbCanvas
          configRef={configRef}
          background={config.background}
          paused={isPaused}
        />
      </View>
    </View>
  );
}

export default GradientOrb;
