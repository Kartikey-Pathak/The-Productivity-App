import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

/**
 * Configuration options for the gradient orb.
 * All fields are optional and fall back to sensible defaults.
 */
export type GradientOrbConfig = {
  /** CSS color string for the canvas background. @default "#000000" */
  background?: string;
  /** Hue rotation in degrees applied to all gradient colors. @default 0 */
  hue?: number;
  /** Constant rotation speed of the orb (radians/sec). @default 0.3 */
  rotationSpeed?: number;
  /** Scale of the noise pattern inside the orb. @default 0.65 */
  noiseScale?: number;
  /** Inner radius of the orb glow (0–1). @default 0.1 */
  innerRadius?: number;
  /** Normalized audio activity (0–1) for reactive animation. @default 0 */
  reactivity?: number;
  /** Enables rhythmic pulsing while the agent is speaking. @default false */
  isSpeaking?: boolean;
};

export const GRADIENT_ORB_DEFAULTS: Required<GradientOrbConfig> = {
  background: "#000000",
  hue: 0,
  rotationSpeed: 0.3,
  noiseScale: 0.65,
  innerRadius: 0.1,
  reactivity: 0,
  isSpeaking: false,
};

export function useGradientOrbConfig(
  configOverrides?: GradientOrbConfig,
): Required<GradientOrbConfig> {
  return useMemo(
    () => ({
      background:
        configOverrides?.background ?? GRADIENT_ORB_DEFAULTS.background,
      hue: configOverrides?.hue ?? GRADIENT_ORB_DEFAULTS.hue,
      rotationSpeed:
        configOverrides?.rotationSpeed ?? GRADIENT_ORB_DEFAULTS.rotationSpeed,
      noiseScale:
        configOverrides?.noiseScale ?? GRADIENT_ORB_DEFAULTS.noiseScale,
      innerRadius:
        configOverrides?.innerRadius ?? GRADIENT_ORB_DEFAULTS.innerRadius,
      reactivity:
        configOverrides?.reactivity ?? GRADIENT_ORB_DEFAULTS.reactivity,
      isSpeaking:
        configOverrides?.isSpeaking ?? GRADIENT_ORB_DEFAULTS.isSpeaking,
    }),
    [
      configOverrides?.background,
      configOverrides?.hue,
      configOverrides?.rotationSpeed,
      configOverrides?.noiseScale,
      configOverrides?.innerRadius,
      configOverrides?.reactivity,
      configOverrides?.isSpeaking,
    ],
  );
}

const BASE_COLOR_0: readonly [number, number, number] = [0.239, 0.353, 1.0];
const BASE_COLOR_1: readonly [number, number, number] = [0.616, 0.0, 1.0];
const BASE_COLOR_2: readonly [number, number, number] = [1.0, 0.373, 0.122];

function setAdjustedHueColor(
  target: THREE.Vector3,
  [r, g, b]: readonly [number, number, number],
  hueDeg: number,
) {
  if (Math.abs(hueDeg) < 0.001) {
    target.set(r, g, b);
    return;
  }

  const hueRad = (hueDeg * Math.PI) / 180;
  const cosA = Math.cos(hueRad);
  const sinA = Math.sin(hueRad);

  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const i = 0.596 * r - 0.274 * g - 0.322 * b;
  const q = 0.211 * r - 0.523 * g + 0.312 * b;

  const iRot = i * cosA - q * sinA;
  const qRot = i * sinA + q * cosA;

  target.set(
    y + 0.956 * iRot + 0.621 * qRot,
    y - 0.272 * iRot - 0.647 * qRot,
    y - 1.106 * iRot + 1.703 * qRot,
  );
}

const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision mediump float;

  uniform float iTime;
  uniform vec3 iResolution;
  uniform float rot;
  uniform float noiseScale;
  uniform float innerRadius;
  uniform vec3 uColor0;
  uniform vec3 uColor1;
  uniform vec3 uColor2;

  varying vec2 vUv;

  // --- 3D simplex noise (hash-based) ---

  vec3 hash33(vec3 p3) {
    p3 = fract(p3 * vec3(0.1031, 0.11369, 0.13787));
    p3 += dot(p3, p3.yxz + 19.19);
    return -1.0 + 2.0 * fract(vec3(p3.x + p3.y, p3.x + p3.z, p3.y + p3.z) * p3.zyx);
  }

  float snoise3(vec3 p) {
    const float K1 = 0.333333333;
    const float K2 = 0.166666667;
    vec3 i = floor(p + (p.x + p.y + p.z) * K1);
    vec3 d0 = p - (i - (i.x + i.y + i.z) * K2);
    vec3 e = step(vec3(0.0), d0 - d0.yzx);
    vec3 i1 = e * (1.0 - e.zxy);
    vec3 i2 = 1.0 - e.zxy * (1.0 - e);
    vec3 d1 = d0 - (i1 - K2);
    vec3 d2 = d0 - (i2 - K1);
    vec3 d3 = d0 - 0.5;
    vec4 h = max(0.6 - vec4(dot(d0, d0), dot(d1, d1), dot(d2, d2), dot(d3, d3)), 0.0);
    vec4 n = h * h * h * h * vec4(
      dot(d0, hash33(i)),
      dot(d1, hash33(i + i1)),
      dot(d2, hash33(i + i2)),
      dot(d3, hash33(i + 1.0))
    );
    return dot(vec4(31.316), n);
  }

  // --- Orb rendering ---

  vec4 extractAlpha(vec3 colorIn) {
    float a = max(max(colorIn.r, colorIn.g), colorIn.b);
    return vec4(colorIn.rgb / (a + 1e-5), a);
  }

  float light1(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * attenuation);
  }

  float light2(float intensity, float attenuation, float dist) {
    return intensity / (1.0 + dist * dist * attenuation);
  }

  vec4 draw(vec2 uv) {
    float len = length(uv);
    // Pixels outside unit radius evaluate to alpha 0; skip noise & lighting math
    if (len >= 1.0) {
      return vec4(0.0);
    }

    float pulse = sin(iTime * 1.5) * 0.02;
    float n0 = snoise3(vec3(uv * noiseScale, iTime * 0.5)) * 0.5 + 0.5;
    float r0 = mix(mix(innerRadius + pulse, 1.0, 0.4), mix(innerRadius + pulse, 1.0, 0.6), n0);

    float d0 = abs(len - r0);
    float v0 = light1(1.0, 10.0, d0);
    v0 *= smoothstep(r0 * 1.05, r0, len);
    float cl = cos(atan(uv.y, uv.x) + iTime * 2.0) * 0.5 + 0.5;

    float a = iTime * -1.0;
    vec2 pos = vec2(cos(a), sin(a)) * r0;
    float d = distance(uv, pos);
    float v1 = light2(1.5, 5.0, d);
    v1 *= light1(1.0, 50.0, d0);

    float v2 = smoothstep(1.0, mix(innerRadius, 1.0, n0 * 0.5), len);
    float v3 = smoothstep(innerRadius, mix(innerRadius, 1.0, 0.5), len);

    vec3 col = mix(uColor1, uColor2, cl);
    col = mix(col, uColor0, n0);
    col = mix(vec3(0.0), col, v0);
    col = (col + v1) * v2 * v3;
    col = clamp(col, 0.0, 1.0);

    return extractAlpha(col);
  }

  void main() {
    vec2 center = iResolution.xy * 0.5;
    float size = min(iResolution.x, iResolution.y);
    vec2 uv = (vUv * iResolution.xy - center) / size * 2.0;

    float s = sin(rot);
    float c = cos(rot);
    uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y);

    vec4 col = draw(uv);
    gl_FragColor = vec4(col.rgb * col.a, col.a);
  }
`;

export function GradientScene({
  config,
}: {
  config: Required<GradientOrbConfig>;
}) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const configRef = useRef(config);
  const { size, viewport } = useThree();
  const rotRef = useRef(0);
  const lastTimeRef = useRef(0);
  const smoothReactivityRef = useRef(0);
  const hueRef = useRef(GRADIENT_ORB_DEFAULTS.hue);
  const lastAppliedHueRef = useRef(GRADIENT_ORB_DEFAULTS.hue);
  const lastSizeRef = useRef({ w: 0, h: 0 });

  useEffect(() => {
    configRef.current = config;
  }, [config]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
    );
    geo.setAttribute(
      "uv",
      new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2),
    );
    return geo;
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  const uniforms = useMemo(
    () => ({
      iTime: { value: 0 },
      iResolution: { value: new THREE.Vector3(1, 1, 1) },
      rot: { value: 0 },
      noiseScale: { value: GRADIENT_ORB_DEFAULTS.noiseScale },
      innerRadius: { value: GRADIENT_ORB_DEFAULTS.innerRadius },
      uColor0: { value: new THREE.Vector3(...BASE_COLOR_0) },
      uColor1: { value: new THREE.Vector3(...BASE_COLOR_1) },
      uColor2: { value: new THREE.Vector3(...BASE_COLOR_2) },
    }),
    [],
  );

  useFrame((state) => {
    if (!materialRef.current) return;

    const current = configRef.current;
    const t = state.clock.elapsedTime;
    const dt = Math.min(t - lastTimeRef.current, 0.1);
    lastTimeRef.current = t;

    const speakingWave = current.isSpeaking
      ? 0.35 +
        0.25 * Math.sin(t * 5.2) +
        0.15 * Math.sin(t * 8.7 + 1.1)
      : 0;
    const targetActivity = Math.max(current.reactivity, speakingWave);
    smoothReactivityRef.current +=
      (targetActivity - smoothReactivityRef.current) * Math.min(1, dt * 10);
    const activity = smoothReactivityRef.current;

    rotRef.current += dt * (current.rotationSpeed + activity * 1.1);
    hueRef.current += (current.hue - hueRef.current) * Math.min(1, dt * 5);

    const u = materialRef.current.uniforms;
    if (
      !u.iTime ||
      !u.rot ||
      !u.iResolution ||
      !u.noiseScale ||
      !u.innerRadius ||
      !u.uColor0 ||
      !u.uColor1 ||
      !u.uColor2
    ) {
      return;
    }

    const w = Math.max(size.width * viewport.dpr, 1);
    const h = Math.max(size.height * viewport.dpr, 1);
    if (w !== lastSizeRef.current.w || h !== lastSizeRef.current.h) {
      lastSizeRef.current.w = w;
      lastSizeRef.current.h = h;
      u.iResolution.value.set(w, h, w / h);
    }

    if (Math.abs(hueRef.current - lastAppliedHueRef.current) > 0.01) {
      lastAppliedHueRef.current = hueRef.current;
      setAdjustedHueColor(u.uColor0.value, BASE_COLOR_0, hueRef.current);
      setAdjustedHueColor(u.uColor1.value, BASE_COLOR_1, hueRef.current);
      setAdjustedHueColor(u.uColor2.value, BASE_COLOR_2, hueRef.current);
    }

    u.iTime.value = t;
    u.rot.value = rotRef.current;
    u.noiseScale.value = current.noiseScale + activity * 0.45;
    u.innerRadius.value = Math.min(0.6, current.innerRadius + activity * 0.24);
  });

  return (
    <mesh geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}
