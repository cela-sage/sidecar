import { execFileSync } from "node:child_process";
import { existsSync, globSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

interface Copy {
  api: string;
  tools?: string;
  version: number[];
}

interface Paths {
  api: string;
  tools?: string;
}

const TYPES = ".claude-plugin/types";
const API = "claude-code/index.d.ts";
const TOOLS = "claude-code-tools/index.d.ts";

const versionOf = (text: string): number[] => {
  const [, version = ""] = /^\/\/ Written by Claude Code ([\d.]+)\./.exec(text) ?? [];
  return version.split(".").map(Number);
};

const isNewer = (version: number[], than: number[]): boolean => {
  const at = version.findIndex((part, index) => part !== (than[index] ?? 0));
  return at >= 0 && (version[at] ?? 0) > (than[at] ?? 0);
};

const textOf = (path: string): string | undefined => (existsSync(path) ? readFileSync(path, "utf8") : undefined);

const copyOf = ({ api, tools }: Paths): Copy | undefined => {
  const text = textOf(api);
  const beside = tools ? textOf(tools) : undefined;
  return text ? { api: text, ...(beside ? { tools: beside } : {}), version: versionOf(text) } : undefined;
};

// A mod's folder keeps the built-in tools beside the API and the skill's copy keeps both in one file, while the MCP listing is one session's servers.
const lay = (): void => {
  const checkout = dirname(
    execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).trim(),
  );
  const engine = `/tmp/claude-${process.getuid?.()}/bundled-skills/*/*/plugin-authoring/types/claude-code.d.ts`;
  const found = [
    ...[TYPES, join(checkout, TYPES)].map((folder) => copyOf({ api: join(folder, API), tools: join(folder, TOOLS) })),
    ...globSync(engine).map((api) => copyOf({ api })),
  ];
  let newest: Copy | undefined;
  for (const copy of found) if (copy && (!newest || isNewer(copy.version, newest.version))) newest = copy;
  if (!newest) {
    console.error("No Claude Code types to check hooks/ against. Load the plugin-authoring skill once in any session.");
    process.exitCode = 1;
    return;
  }
  const api = join(TYPES, API);
  const tools = join(TYPES, TOOLS);
  mkdirSync(dirname(api), { recursive: true });
  writeFileSync(api, newest.api);
  if (!newest.tools) return rmSync(dirname(tools), { recursive: true, force: true });
  mkdirSync(dirname(tools), { recursive: true });
  writeFileSync(tools, newest.tools);
};

lay();
