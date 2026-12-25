import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "./broken";
import type { MessageTaken } from "../shared/types/conversation/turn/message";

import { MessageTool } from "../shared/utils/conversation/message/tool";
import { MessageTold } from "../shared/utils/conversation/message/told";
import { settleOwed } from "./conversation/owed";

type On = Parameters<Register>[0];

const WAIT_MS = 5000;
const REASON = "Texting the user is what Sidecar gives its agents this tool for";
const NOT_YOURS = "Only the conversation the user reads texts them, so report to it instead";

// Beside a prompt typed at this terminal, whose reader sees the plain reply and no message, though they can write on from Sidecar.
export const TYPED =
  "Typed in the terminal, where your plain reply is what they read, so answer there. A message without this line comes from Sidecar, so answer that one with `message`, in this turn too.";

const isTaken = (value: unknown): value is MessageTaken =>
  !!value && typeof value === "object" && (!("refused" in value) || typeof value.refused === "string");

// An emoji lands on their newest message in this chat, so whether it answers them is Sidecar's to tell.
const hasWords = ({ text, ask, attach }: { text: unknown; ask: unknown; attach: unknown }): boolean =>
  !!ask || (typeof text === "string" && !!text.trim()) || (Array.isArray(attach) && !!attach.length);

let isJustSent = false;

// A server that is down costs only the check, since the transcript holds the message either way.
async function refusalOf(
  $: EngineInterface,
  { api, input }: { api: string; input: unknown },
): Promise<string | undefined> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/said`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
    timeoutMs: WAIT_MS,
  });
  const said: unknown = reply.ok ? JSON.parse(reply.text) : undefined;
  return isTaken(said) ? said.refused : undefined;
}

/** Gives a conversation the tool its agent texts the user with, before its first turn. */
export async function offerMessage($: EngineInterface): Promise<void> {
  await $.tool.register({
    name: MessageTool.NAME,
    title: "Message to the user",
    description: MessageTold.DESCRIPTION,
    isDeferred: false,
    inputSchema: MessageTold.INPUT,
  });
}

/** Whether the turn ends on a message, which leaves its closing words nothing to add. */
export const endsOnMessage = (): boolean => {
  const isEnding = isJustSent;
  isJustSent = false;
  return isEnding;
};

/** Any other call is work, so words after it are news again. */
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
    const { text, ask, attach, react } = e;
    const refused = await refusalOf($, { api, input: { text, ask, attach, react } }).catch(() => undefined);
    if (refused) return { deny: refused };
    isJustSent = true;
    if (hasWords({ text, ask, attach })) await settleOwed($).catch(() => undefined);
    return { result: "Sent" };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));
};
