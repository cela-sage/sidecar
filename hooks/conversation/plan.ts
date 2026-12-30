import type { EngineInterface, Register } from "claude-code";

import { Json } from "../../lib/json";
import { MessageTool } from "../../shared/utils/conversation/message/tool";
import { tellBroken } from "../broken";
import { ask } from "../tell";

type On = Parameters<Register>[0];

const QUIET_MS = 10_000;
const WAIT_MS = 2000;
const STARTS = new Set(["Agent", "Edit", "NotebookEdit", "Write"]);
const SPEAKS = new Set<string>([MessageTool.ID, "AskUserQuestion"]);

let wroteAt: number | undefined;

export const awaitPlan = (at: number): void => {
  wroteAt = at;
};

async function missingPlan($: EngineInterface, api: string): Promise<string | undefined> {
  const said = await ask($, { api, path: "plan", body: {}, timeoutMs: WAIT_MS });
  return Json.text(Json.recordOf(said ?? "")?.missing);
}

/** The user reads a chat, so work they or another agent hand over starts with a word on it, and only a quick look goes without. */
export const registerPlan = (on: On, api: string): void => {
  on("tool.call", { tool: /./ }, async ($, e, next) => {
    if (e.agentId || !wroteAt || SPEAKS.has(e.tool)) return next(e);
    const isStart = STARTS.has(e.tool) || (e.tool === "Bash" && !!e.run_in_background);
    if (!isStart && (await $.clock.now()) - wroteAt < QUIET_MS) return next(e);
    wroteAt = undefined;
    const deny = await missingPlan($, api);
    return deny ? { deny } : next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));
};
