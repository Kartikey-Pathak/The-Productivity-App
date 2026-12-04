interface NodeFs {
  existsSync: (path: string) => boolean;
  readFileSync: (path: string, encoding: "utf8") => string;
}

interface NodePath {
  resolve: (...paths: string[]) => string;
}

/**
 * Reads a server-only environment variable from process.env, falling back
 * to a local or parent .env file when Expo runs from a subdirectory.
 */
export function getServerEnv(...names: string[]): string | undefined {
  for (const name of names) {
    const value = process.env[name]?.trim();
    if (value) return value;
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require("node:fs") as NodeFs;
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require("node:path") as NodePath;

  const candidatePaths = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "..", ".env"),
  ];

  for (const envPath of candidatePaths) {
    if (!fs.existsSync(envPath)) continue;

    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;

      const eqIndex = line.indexOf("=");
      if (eqIndex === -1) continue;

      const key = line.slice(0, eqIndex).trim();
      if (names.includes(key)) {
        const value = line
          .slice(eqIndex + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
        if (value) return value;
      }
    }
  }

  return undefined;
}
