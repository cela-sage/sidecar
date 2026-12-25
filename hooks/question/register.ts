import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "../broken";
import { askOwed } from "../conversation/owed";
import { fallbackLine, tellBlocked } from "../permission/blocked";
import { LongPoll } from "./long-poll";
import { OWN_FLOW, Permission } from "../permission/dialog";
import { Question } from "./race";
import { tell } from "../tell";
import { titleAsk } from "../title";

type On = Parameters<Register>[0];

let poll: LongPoll | undefined;

export function openPoll($: EngineInterface, api: string): void {
  poll = LongPoll.create(api, {
    id: () => $.session.id(),
    fetch: (url, init) => $.http.fetch(url, init),
    rest: async (ms) => void (await $.process.run(["sleep", String(ms / 1000)], { timeoutMs: 2 * ms })),
  });
}

// The engine runs PermissionRequest beside the terminal's dialog and ignores it once the dialog is answered, so it only waits.
export const registerAsks = (on: On, api: string): void => {
  on("tool.call", { tool: "AskUserQuestion" }, async ($, e, next) => {
    if (!e.tool_use_id || !poll) return next(e);
    const opened = await poll.open({ ref: e.tool_use_id, questions: e.questions, signal: next.signal });
    const raced = await Question.race(next(e), opened.port);
    opened.close();
    if (raced.from === "dialog") return raced.result;
    if (raced.from === "gone") return { deny: "The question was dismissed." };
    return { result: { questions: e.questions, answers: raced.answers } };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.call", next }));

  on("classic.PermissionRequest", async ($, e, next) => {
    if (!poll || OWN_FLOW.has(e.tool_name)) return next(e);
    const beneath = await next(e);
    if (beneath.decision) return beneath;
    const answered = new AbortController();
    next.signal.addEventListener("abort", () => answered.abort(), { once: true });
    const forget = Permission.wait(e, () => answered.abort());
    const line = e.permission_mode === "auto" ? await fallbackLine($) : undefined;
    const opened = await poll.open({
      ref: `permission-${crypto.randomUUID()}`,
      questions: [Permission.askOf(e, line)],
      signal: answered.signal,
    });
    const answers = await Question.hear(opened.port);
    opened.close();
    forget();
    return answers ? { decision: Permission.decide(e, answers) } : beneath;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.PermissionRequest", next }));

  on("classic.PermissionDenied", async ($, e, next) => {
    void tellBlocked($, {
      api,
      news: { kind: "denied", tool: e.tool_name, input: e.tool_input, reason: e.reason },
    }).catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.PermissionDenied", next }));

  on("classic.PostToolUse", async ($, e, next) => {
    Permission.ran(e);
    void tellBlocked($, { api, news: { kind: "ran", tool: e.tool_name, input: e.tool_input } }).catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.PostToolUse", next }));

  on("classic.PostToolUseFailure", async ($, e, next) => {
    Permission.ran(e);
    void tellBlocked($, {
      api,
      news: { kind: "ran", tool: e.tool_name, input: e.tool_input, error: e.error },
    }).catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.PostToolUseFailure", next }));

  on("classic.Stop", async ($, e, next) => {
    Permission.turnEnded();
    void tell($, { api, path: "background", body: { tasks: e.background_tasks ?? [] } }).catch(() => undefined);
    const done = await next(e);
    const owed = await askOwed($, api).catch(() => undefined);
    const block = [owed, done.block].filter(Boolean).join("\n\n");
    if (block) return { ...done, block };
    const ask = e.stop_hook_active ? undefined : await titleAsk($, api).catch(() => undefined);
    return ask ? { ...done, additionalContext: [...(done.additionalContext ?? []), ask] } : done;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.Stop", next }));
};
