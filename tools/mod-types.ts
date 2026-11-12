import { execFileSync } from "node:child_process";
import { existsSync, globSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

interface Copy {
  text: string;
  version: number[];
}

const LAID = ".claude-plugin/types/claude-code/index.d.ts";

const versionOf = (text: string): number[] => {
  const [, version = ""] = /^\/\/ Written by Claude Code ([\d.]+)\./.exec(text) ?? [];
  return version.split(".").map(Number);
};

const isNewer = (version: number[], than: number[]): boolean => {
  const at = version.findIndex((part, index) => part !== (than[index] ?? 0));
  return at >= 0 && (version[at] ?? 0) > (than[at] ?? 0);
};

// The engine writes its API types only beside a mod it loads, so the gate lays the newest copy any session left.
const lay = (): void => {
  const checkout = dirname(
    execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim(),
  );
  const engine = `/tmp/claude-${process.getuid?.()}/bundled-skills/*/*/plugin-authoring/types/claude-code.d.ts`;
  let newest: Copy | undefined;
  for (const path of [LAID, join(checkout, LAID), ...globSync(engine)]) {
    if (!existsSync(path)) continue;
    const text = readFileSync(path, "utf8");
    const version = versionOf(text);
    if (!newest || isNewer(version, newest.version)) newest = { text, version };
  }
  if (!newest) {
    console.error("No Claude Code types to check hooks/ against. Load the plugin-authoring skill once in any session.");
    process.exitCode = 1;
    return;
  }
  mkdirSync(dirname(LAID), { recursive: true });
  writeFileSync(LAID, newest.text);
};

lay();
