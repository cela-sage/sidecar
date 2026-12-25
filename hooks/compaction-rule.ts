import type { EngineInterface } from "claude-code";

import type { CompactionRule } from "../shared/types/usage";

// Claude Code compacts this far under the window it is given, to leave room for the answer.
const RESERVE = 33_000;
const NONE = "none";

let rule: CompactionRule = {};

const ruleOf = (parsed: unknown): CompactionRule => {
  if (!parsed || typeof parsed !== "object") return {};
  const line = "line" in parsed && typeof parsed.line === "number" ? parsed.line : undefined;
  const focus = "focus" in parsed && typeof parsed.focus === "string" ? parsed.focus : undefined;
  return { ...(line ? { line } : {}), ...(focus ? { focus } : {}) };
};

// The user's own variable is kept beside the one that replaces it, since both last as long as the process does.
async function ownVariable($: EngineInterface): Promise<string> {
  const kept = await $.env.get("SIDECAR_OWN_COMPACT_WINDOW");
  if (kept) return kept === NONE ? "" : kept;
  const own = (await $.env.get("CLAUDE_CODE_AUTO_COMPACT_WINDOW")) ?? "";
  await $.env.set("SIDECAR_OWN_COMPACT_WINDOW", own || NONE);
  return own;
}

/** Compacts this conversation at its seat's line in the middle of a turn too, unless the user's own window is smaller. */
export async function holdRule($: EngineInterface, answer: unknown): Promise<void> {
  const next = ruleOf(answer);
  const isMoved = next.line !== rule.line;
  rule = next;
  if (!isMoved) return;
  const own = await ownVariable($);
  const limit = Number(own || (await $.settings.read({ key: "autoCompactWindow" }))) || Infinity;
  const window = next.line && next.line + RESERVE < limit ? String(next.line + RESERVE) : own;
  await $.env.set("CLAUDE_CODE_AUTO_COMPACT_WINDOW", window || undefined);
}

export const heldRule = (): CompactionRule => rule;
