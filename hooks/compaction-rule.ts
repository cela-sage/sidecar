import type { EngineInterface } from "claude-code";

// Claude Code compacts this far under the window it is given, to leave room for the answer.
const RESERVE = 33_000;
const DEFAULT_WINDOW = 1_000_000;
const NONE = "none";

let line: number | undefined;
let held = 0;

const lineOf = (answer: unknown): number | undefined =>
  answer && typeof answer === "object" && "line" in answer && typeof answer.line === "number" ? answer.line : undefined;

// The user's own variable is kept beside the one that replaces it, since both last as long as the process does.
async function ownVariable($: EngineInterface): Promise<string> {
  const kept = await $.env.get("SIDECAR_OWN_COMPACT_WINDOW");
  if (kept) return kept === NONE ? "" : kept;
  const own = (await $.env.get("CLAUDE_CODE_AUTO_COMPACT_WINDOW")) ?? "";
  await $.env.set("SIDECAR_OWN_COMPACT_WINDOW", own || NONE);
  return own;
}

export async function holdLine($: EngineInterface, answer: unknown): Promise<void> {
  line = lineOf(answer);
  const own = (await ownVariable($)) || (await $.settings.read({ key: "autoCompactWindow" }));
  const window = Math.min(Number(own) || DEFAULT_WINDOW, line ? line + RESERVE : Infinity);
  if (window === held) return;
  held = window;
  await $.env.set("CLAUDE_CODE_AUTO_COMPACT_WINDOW", String(window));
}

export const heldLine = (): number | undefined => line;
