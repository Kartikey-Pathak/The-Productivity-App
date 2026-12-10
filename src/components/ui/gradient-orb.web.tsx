"use client";

import { Canvas } from "@react-three/fiber";
import { useIsFocused } from "expo-router";
import { memo, type MutableRefObject, useEffect, useMemo, useRef } from "react";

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
      dpr={[1, 1.25]}
      frameloop={paused ? "never" : "always"}
      gl={glOptions}
      style={isTransparent ? { background: "transparent" } : undefined}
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
  const config = useGradientOrbConfig(configOverrides);
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const isTransparent = config.background === "transparent";
  const isPaused = paused || !isFocused;

  return (
    <div
      className={`h-full w-full ${className}`}
      style={{
        background: isTransparent ? "transparent" : config.background,
        pointerEvents: "none",
      }}
    >
      <OrbCanvas
        configRef={configRef}
        background={config.background}
        paused={isPaused}
      />
    </div>
  );
}

export default GradientOrb;
