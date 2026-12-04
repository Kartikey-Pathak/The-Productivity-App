"use client";

import { Canvas } from "@react-three/fiber";
import { useMemo } from "react";

import {
  GRADIENT_ORB_DEFAULTS,
  GradientScene,
  type GradientOrbConfig,
} from "./gradient-orb-scene";

export type { GradientOrbConfig };

export function GradientOrb({
  config: configOverrides,
  className = "",
}: {
  config?: GradientOrbConfig;
  className?: string;
}) {
  const configKey = JSON.stringify(configOverrides);
  const config = useMemo(
    () => ({ ...GRADIENT_ORB_DEFAULTS, ...configOverrides }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [configKey],
  );

  const isTransparent = config.background === "transparent";

  return (
    <div
      className={`h-full w-full ${className}`}
      style={{ background: isTransparent ? "transparent" : config.background }}
    >
      <Canvas
        gl={{ antialias: true, alpha: isTransparent }}
        style={isTransparent ? { background: "transparent" } : undefined}
      >
        {!isTransparent && (
          <color attach="background" args={[config.background]} />
        )}
        <GradientScene config={config} />
      </Canvas>
    </div>
  );
}

export default GradientOrb;

