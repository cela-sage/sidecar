import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "../broken";
import { LongPoll } from "./long-poll";
import { Question } from "./race";

type On = Parameters<Register>[0];

let poll: LongPoll | undefined;

export function openPoll($: EngineInterface, api: string): void {
  poll = LongPoll.create(api, {
    id: () => $.session.id(),
    fetch: (url, init) => $.http.fetch(url, init),
    rest: async (ms) => void (await $.process.run(["sleep", String(ms / 1000)], { timeoutMs: 2 * ms })),
  });
}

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
};
