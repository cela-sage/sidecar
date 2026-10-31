import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

const KINDS: Record<string, string> = { kill: "offline", resume: "online" };

const { values } = parseArgs({
  options: {
    home: { type: "string" },
    dry: { type: "boolean", default: false },
  },
});

const expand = (path: string): string => (path.startsWith("~/") ? join(homedir(), path.slice(2)) : path);
const home = expand(values.home ?? join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), ".claude"), "sidecar"));
const channels = join(home, "channels");

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && !!value && !Array.isArray(value);

const relined = (line: string): string | undefined => {
  let entry: unknown;
  try {
    entry = JSON.parse(line);
  } catch {
    return undefined;
  }
  if (!isRecord(entry)) return undefined;
  const kind = typeof entry.kind === "string" ? KINDS[entry.kind] : undefined;
  if (kind) return JSON.stringify({ ...entry, kind });
  if (entry.kind !== "join" || entry.killed !== true) return undefined;
  const { killed: _, ...rest } = entry;
  return JSON.stringify({ ...rest, offline: true });
};

const files = existsSync(channels)
  ? readdirSync(channels)
      .filter((name) => name.endsWith(".jsonl"))
      .map((name) => join(channels, name))
  : [];
let total = 0;
for (const path of files) {
  let count = 0;
  const lines = readFileSync(path, "utf8")
    .split("\n")
    .map((line) => {
      const next = line.trim() ? relined(line) : undefined;
      if (next) count += 1;
      return next ?? line;
    });
  if (!count) continue;
  total += count;
  console.log(`channel  ${path}  ${count}`);
  if (!values.dry) writeFileSync(path, lines.join("\n"));
}
console.log(
  `${values.dry ? "dry run: would rewrite" : "rewrote"} ${total} lines in ${files.length} channels (home ${home})`,
);
