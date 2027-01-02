import type { EngineInterface, Register } from "claude-code";

import { Json } from "../../lib/json";
import { MessageTool } from "../../shared/utils/conversation/message/tool";
import { tellBroken } from "../broken";
import { ask } from "../tell";

type On = Parameters<Register>[0];

interface Due {
  at: number;
  isOnStart: boolean;
}

const QUIET_MS = 10_000;
const WAIT_MS = 2000;
const STARTS = new Set(["Agent", "Edit", "NotebookEdit", "Write"]);
const SPEAKS = new Set<string>([MessageTool.ID, "AskUserQuestion"]);

let due: Due | undefined;

export const awaitPlan = (wroteAt: number): void => {
  due = { at: wroteAt + QUIET_MS, isOnStart: true };
};

async function askPlan($: EngineInterface, api: string): Promise<Record<string, unknown> | undefined> {
  return Json.recordOf((await ask($, { api, path: "plan", body: {}, timeoutMs: WAIT_MS })) ?? "");
}

/** The user reads a chat, so work starts with a word on it, and only a quick look or what follows their reaction goes without. */
export const registerPlan = (on: On, api: string): void => {
  on("tool.call", { tool: /./ }, async ($, e, next) => {
    if (e.agentId || !due || SPEAKS.has(e.tool)) return next(e);
    const isStart = STARTS.has(e.tool) || (e.tool === "Bash" && !!e.run_in_background);
    if (!(isStart && due.isOnStart) && (await $.clock.now()) < due.at) return next(e);
    due = undefined;
    const plan = await askPlan($, api);
    const again = Json.number(plan?.againAt);
    if (again && !due) due = { at: again, isOnStart: false };
    const deny = Json.text(plan?.missing);
    return deny ? { deny } : next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));
};
