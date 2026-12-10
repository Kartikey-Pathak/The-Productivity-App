import { useEffect, useState } from "react";
import { Animated, Easing, Text, View } from "react-native";

const PATTERNS = {
  arrow: { 3: { cells: [1, 2, 3, 0, 1, 2, 1, 2, 3], loop: 7.2, scale: 1 } },
  dots: { 3: { cells: [0, 1, 2, 0, 1, 2, 0, 1, 2], loop: 3, scale: 2.4 } },
  ripple: { 3: { cells: [2, 1, 2, 1, 0, 1, 2, 1, 2], loop: 4.8, scale: 1.5 } },
  spiral: {
    3: { cells: [0, 1, 2, 7, 8, 3, 6, 5, 4], loop: 9, scale: 1.2, lit: 0.35 },
  },
  orbit: {
    3: { cells: [0, 1, 2, 7, null, 3, 6, 5, 4], loop: 8, scale: 1.2 },
    4: {
      cells: [0, 1, 2, 3, 11, null, null, 4, 10, null, null, 5, 9, 8, 7, 6],
      loop: 6,
      scale: 1.2,
      lit: 0.45,
    },
  },
  snake: {
    3: { cells: [0, 1, 2, 5, 4, 3, 6, 7, 8], loop: 9, scale: 1, lit: 0.35 },
    4: {
      cells: [0, 1, 2, 3, 7, 6, 5, 4, 8, 9, 10, 11, 15, 14, 13, 12],
      loop: 16,
      scale: 1,
      lit: 0.25,
    },
  },
  sweep: {
    4: {
      cells: [0, 1, 2, 3, 1, 2, 3, 4, 2, 3, 4, 5, 3, 4, 5, 6],
      loop: 5,
      scale: 1,
      lit: 0.45,
    },
  },
  spin: {
    4: {
      cells: [0, 0, 1, 1, 0, 0, 1, 1, 3, 3, 2, 2, 3, 3, 2, 2],
      loop: 4,
      scale: 1.6,
      lit: 0.35,
    },
  },
  rain: {
    4: {
      cells: [0, 2, 1, 3, 1, 3, 2, 4, 2, 4, 3, 5, 3, 5, 4, 6],
      loop: 4,
      scale: 1.2,
      lit: 0.35,
    },
  },
  pulse: {
    4: {
      cells: [2, 1, 1, 2, 1, 0, 0, 1, 1, 0, 0, 1, 2, 1, 1, 2],
      loop: 2.4,
      scale: 2.5,
      lit: 0.45,
    },
  },
};

const DEFAULT_PATTERN = { 3: "orbit", 4: "sweep" };

const MARKS = {
  3: { done: [2, 3, 5, 7], error: [0, 2, 4, 6, 8] },
  4: { done: [7, 8, 10, 13], error: [0, 3, 5, 6, 9, 10, 12, 15] },
};

function resolvePattern(pattern, grid) {
  if (typeof pattern === "string") {
    const named = PATTERNS[pattern];
    return (named && named[grid]) || PATTERNS[DEFAULT_PATTERN[grid]][grid];
  }
  const cells = Array.from(
    { length: grid * grid },
    (_, i) => pattern.cells?.[i] ?? null,
  );
  const max = Math.max(0, ...cells.filter((v) => v != null));
  return {
    cells,
    loop: pattern.loop ?? max + 4.2,
    scale: pattern.scale ?? 1,
    lit: pattern.lit ?? 0.62,
  };
}

function formatDeciseconds(ds) {
  return ds < 600
    ? `${(ds / 10).toFixed(1)}s`
    : `${Math.floor(ds / 600)}m ${((ds % 600) / 10).toFixed(1)}s`;
}

function LatticeCell({
  size,
  radius,
  color,
  idleOpacity,
  delay,
  cycle,
  lit,
  isHole,
  active,
  glow,
  glowColor,
}) {
  const [opacity] = useState(
    () => new Animated.Value(isHole ? idleOpacity * 0.47 : idleOpacity),
  );

  useEffect(() => {
    if (isHole || !active) return;

    opacity.setValue(idleOpacity);
    const d1 = Math.max(40, Math.round(cycle * lit * 0.29));
    const d2 = Math.max(40, Math.round(cycle * lit * 0.39));
    const d3 = Math.max(40, Math.round(cycle * lit * 0.32));
    const d4 = Math.max(0, cycle - d1 - d2 - d3);

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 1,
          duration: d1,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.delay(d2),
        Animated.timing(opacity, {
          toValue: idleOpacity,
          duration: d3,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        ...(d4 > 0 ? [Animated.delay(d4)] : []),
      ]),
    );

    const timer = setTimeout(() => loop.start(), delay);
    return () => {
      clearTimeout(timer);
      loop.stop();
    };
  }, [active, cycle, delay, idleOpacity, isHole, lit, opacity]);

  return (
    <Animated.View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: color,
        opacity,
        ...(glow && !isHole
          ? {
              shadowColor: glowColor || color,
              shadowOffset: { width: 0, height: 0 },
              shadowOpacity: 0.75,
              shadowRadius: size * 0.9,
            }
          : null),
      }}
    />
  );
}

export default function LatticeLoader({
  label = "Thinking",
  doneLabel = "Done in",
  errorLabel = "Failed after",
  status = "working",
  pattern = "orbit",
  grid = 3,
  shape = "round",
  color = "#222321",
  doneColor = "#22c55e",
  errorColor = "#ef4444",
  cellSize = 6,
  gap = 2,
  fontSize = 14,
  step = 90,
  idleOpacity = 0.15,
  glow = false,
  glowColor = "",
  showTimer = true,
  elapsed,
  style,
}) {
  const n = grid === 4 ? 4 : 3;
  const pat = resolvePattern(pattern, n);
  const marks = MARKS[n];
  const d = step * (pat.scale ?? 1);
  const cycle = Math.round(pat.loop * d);
  const lit = pat.lit ?? 0.62;
  const radius =
    shape === "round" ? cellSize / 2 : Math.max(1, cellSize * 0.25);
  const gridSize = n * cellSize + (n - 1) * gap;

  const [ds, setDs] = useState(0);

  useEffect(() => {
    if (elapsed != null || status !== "working") return;

    const startedAt = Date.now();
    const id = setInterval(() => {
      setDs(Math.floor((Date.now() - startedAt) / 100));
    }, 100);
    return () => clearInterval(id);
  }, [status, elapsed]);

  const mark = status === "error" ? "error" : "done";
  const markColor = status === "error" ? errorColor : doneColor;
  const activeLabel =
    status === "working" ? label : status === "done" ? doneLabel : errorLabel;
  const displayDs = elapsed != null ? Math.round(elapsed * 10) : ds;

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={activeLabel}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: Math.round(fontSize * 0.625),
        },
        style,
      ]}
    >
      <View
        style={{
          width: gridSize,
          height: gridSize,
          flexDirection: "row",
          flexWrap: "wrap",
          gap,
        }}
      >
        {status === "working"
          ? pat.cells.map((unit, i) => (
              <LatticeCell
                key={i}
                size={cellSize}
                radius={radius}
                color={color}
                idleOpacity={idleOpacity}
                delay={unit == null ? 0 : Math.round(unit * d)}
                cycle={cycle}
                lit={lit}
                isHole={unit == null}
                active
                glow={glow}
                glowColor={glowColor}
              />
            ))
          : pat.cells.map((_, i) => {
              const on = marks[mark].includes(i);
              return (
                <View
                  key={i}
                  style={{
                    width: cellSize,
                    height: cellSize,
                    borderRadius: radius,
                    backgroundColor: on ? markColor : color,
                    opacity: on ? 1 : idleOpacity,
                    ...(glow && on
                      ? {
                          shadowColor: glowColor || markColor,
                          shadowOffset: { width: 0, height: 0 },
                          shadowOpacity: 0.75,
                          shadowRadius: cellSize * 0.9,
                        }
                      : null),
                  }}
                />
              );
            })}
      </View>

      <Text
        style={{
          fontSize,
          lineHeight: Math.round(fontSize * 1.25),
          fontWeight: "500",
          color,
        }}
      >
        {activeLabel}
      </Text>

      {showTimer ? (
        <Text
          style={{
            fontSize: Math.round(fontSize * 0.875),
            lineHeight: Math.round(fontSize * 1.2),
            fontVariant: ["tabular-nums"],
            color,
            opacity: 0.6,
          }}
        >
          {formatDeciseconds(displayDs)}
        </Text>
      ) : null}
    </View>
  );
}
