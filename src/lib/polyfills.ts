// React Native's process shim omits emitWarning(), which packages like three.cjs call on load
if (
  typeof process !== "undefined" &&
  typeof process.emitWarning !== "function"
) {
  (process as { emitWarning?: (...args: unknown[]) => void }).emitWarning =
    () => {};
}

