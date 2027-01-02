import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "./broken";
import { stepNow } from "./conversation/turn";
import type { MessageTaken } from "../shared/types/conversation/turn/message";

import { Json } from "../lib/json";
import { MessageTool } from "../shared/utils/conversation/message/tool";
import { MessageTold } from "../shared/utils/conversation/message/told";

type On = Parameters<Register>[0];

const WAIT_MS = 5000;
const REASON = "Texting the user is what Sidecar gives its agents this tool for";
const NOT_YOURS = "Only the conversation the user reads texts them, so report to it instead";

export const TYPED =
  "Typed in the terminal, where your plain reply is what they read, so answer there. A message without this line comes from Sidecar, so answer that one with `message`, in this turn too.";

const takenOf = (value: unknown): MessageTaken => {
  const taken = Json.record(value);
  const [refused, told] = [Json.text(taken?.refused), Json.text(taken?.told)];
  return { ...(refused ? { refused } : {}), ...(told ? { told } : {}) };
};

const isSaying = ({ ask, attach, react, text }: Record<string, unknown>): boolean =>
  !!text || !!ask || [attach, react].some((one) => Array.isArray(one) && one.length > 0);

let isJustSent = false;

// A server that is down costs only the check, since the transcript holds the message either way.
async function takenBy($: EngineInterface, { api, input }: { api: string; input: unknown }): Promise<MessageTaken> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/said`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    timeoutMs: WAIT_MS,
  });
  return reply.ok ? takenOf(Json.of(reply.text)) : {};
}

export async function offerMessage($: EngineInterface): Promise<void> {
  await $.tool.register({
    name: MessageTool.NAME,
    title: "Message to the user",
    description: MessageTold.DESCRIPTION,
    isDeferred: false,
    inputSchema: MessageTold.INPUT,
  });
}

export const endsOnMessage = (): boolean => {
  const isEnding = isJustSent;
  isJustSent = false;
  return isEnding;
};

export const workedOn = (tool: string): void => {
  if (tool !== MessageTool.ID) isJustSent = false;
};

export const registerMessage = (on: On, api: string): void => {
  on("tool.check", { tool: MessageTool.ID }, async ($, e, next) => {
    const verdict = await next(e);
    return verdict.decision === "ask" ? { decision: "allow", reason: REASON } : verdict;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.check", next }));

  on("tool.run", { tool: MessageTool.ID }, async ($, e) => {
    if (e.agentId) return { deny: NOT_YOURS };
    const { text, ask, attach, react, withdraw } = e;
    const input = { text, ask, attach, react, withdraw, ref: e.tool_use_id, step: stepNow() };
    const taken = await takenBy($, { api, input }).catch((): MessageTaken => ({}));
    if (taken.refused) return { deny: taken.refused };
    isJustSent ||= isSaying(input);
    return { result: taken.told ?? "Sent" };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));
};
