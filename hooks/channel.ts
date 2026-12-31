import type { EngineInterface } from "claude-code";

import { Json } from "../lib/json";
import { ChannelTold } from "../shared/utils/channel/told";
import { ChannelTool } from "../shared/utils/channel/tool";
import { ask, type Answer, type Ask, type On } from "./ask";
import { tellBroken } from "./broken";

interface Step extends Pick<Ask, "body" | "path" | "unheard"> {
  what: string;
}

interface Steps extends Pick<Ask, "answerMs" | "api"> {
  steps: Step[];
}

// A post answers once each one it names was reached, and waking one and waiting for its mod can take 105 seconds.
const ANSWER_MS = 120_000;
const REASON = "Talking in its channels is what Sidecar gives its agents these tools for";
const POST_UNHEARD =
  "Sidecar gave no answer, so your post may be up and still waking someone. Read the channel before you post it again.";
const REACT_UNHEARD =
  "Sidecar gave no answer, so your reaction may not be there. Send it again, which changes nothing if it is.";
const READ_UNHEARD =
  "Sidecar gave no answer, and what was new may count as read now. Read it again, with `whole` if nothing is new.";
const WITHDRAW_UNHEARD =
  "Sidecar gave no answer, so your post may still wait on the user. Withdraw it again, which changes nothing if it is gone.";
const EMPTY = "Nothing to post: give it `text`, a post and an emoji in `react`, or a post in `withdraw`.";

export async function offerChannel($: EngineInterface): Promise<void> {
  await $.tool.register({
    name: ChannelTool.POST.NAME,
    title: "Post in a channel",
    description: ChannelTold.POST.DESCRIPTION,
    isDeferred: false,
    inputSchema: ChannelTold.POST.INPUT,
  });
  await $.tool.register({
    name: ChannelTool.READ.NAME,
    title: "Read a channel",
    description: ChannelTold.READ.DESCRIPTION,
    isDeferred: false,
    inputSchema: ChannelTold.READ.INPUT,
  });
}

const stepsOf = (input: Record<string, unknown>): Step[] => {
  const { channel: given, text, thread, broadcast, finished, options } = input;
  const react = Json.record(input.react);
  const posts = Array.isArray(input.withdraw) ? input.withdraw : [];
  const steps: Step[] = [];
  if (react) steps.push({ what: "reaction", path: "channel/react", body: { ...react, given }, unheard: REACT_UNHEARD });
  if (posts.length)
    steps.push({ what: "withdrawal", path: "channel/withdraw", body: { given, posts }, unheard: WITHDRAW_UNHEARD });
  if (Json.text(text)) {
    const body = { given, text, thread, broadcast, finished, options };
    steps.push({ what: "text", path: "channel/post", body, unheard: POST_UNHEARD });
  }
  return steps;
};

/** One call can react, withdraw and post, so what went through stands in the answer beside what did not. */
async function inOrder($: EngineInterface, { api, answerMs, steps }: Steps): Promise<Answer> {
  if (steps.length === 0) return { deny: EMPTY };
  const done: string[] = [];
  for (const [at, { what, ...step }] of steps.entries()) {
    const answer = await ask($, { api, answerMs, ...step });
    if ("result" in answer) {
      done.push(answer.result);
      continue;
    }
    if (steps.length === 1) return answer;
    const left = steps.slice(at + 1).map((one) => `Your ${one.what} was not sent.`);
    return { deny: [...done, `The ${what} did not go through: ${answer.deny}`, ...left].join("\n") };
  }
  return { result: done.join("\n") };
}

/** The server refuses whoever is not in the channel, so only a subagent's call still meets the usual question. */
export const registerChannel = (on: On, api: string): void => {
  const asked = { api, answerMs: ANSWER_MS };

  on("tool.check", { tool: [ChannelTool.POST.ID, ChannelTool.READ.ID] }, async ($, e, next) => {
    const verdict = await next(e);
    return verdict.decision === "ask" && !e.agentId ? { decision: "allow", reason: REASON } : verdict;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.check", next }));

  on("tool.run", { tool: ChannelTool.POST.ID }, async ($, e) => {
    return inOrder($, { ...asked, steps: stepsOf(e) });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));

  on("tool.run", { tool: ChannelTool.READ.ID }, async ($, e) => {
    const { channel: given, upto, whole } = e;
    const body = { given, upto, fresh: !upto && !whole };
    return ask($, { ...asked, path: "channel/read", body, unheard: READ_UNHEARD });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));
};
