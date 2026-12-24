import type { EngineInterface, Register } from "claude-code";

import type { MessageTaken } from "../shared/types/conversation/turn/message";

import { MessageTool } from "../shared/utils/conversation/message/tool";
import { settleOwed } from "./conversation/owed";

type On = Parameters<Register>[0];
type ToolSpec = Parameters<EngineInterface["tool"]["register"]>[0];

const WAIT_MS = 5000;
const REASON = "Texting the user is what Sidecar gives its agents this tool for";
const NOT_YOURS = "Only the conversation the user reads texts them, so report to it instead";

// Beside a prompt typed at this terminal, whose reader sees the plain reply and no message.
export const TYPED = "Typed in the terminal, where your plain reply is what they read, so answer there.";

const DESCRIPTION = `Texts the user in Sidecar, the app they read you in. They see the messages you send here and nothing else: what you write between steps and your thinking stay folded behind one line they can open. So an answer, a question, a result and what blocks you all go through this tool, and where a rule speaks of your reply or your answer, it means the message you send.

Never leave them without an answer. Every turn they start gets at least one message or reaction from you, even when there is nothing to do, and it can't end before that.

Text the way a person does. Before work that takes more than a moment, say in one line what you will do. After that, send a message when there is something for them: a result, a picture worth a look, a choice only they can make, a blocker. One message holds one thought, so two short ones read better than one long one, and none only says that you are still working.

Show things with \`attach\` and leave their paths and ids out of \`text\`: a picture, video, sound, page or any other file by its full path, a channel thread by its channel and post, a ticket, an agent, a web address. \`text\` takes the same markdown and components as any answer. \`react\` puts emojis on their newest message, one or several, with words or without, such as 👀 as long work starts, and a reaction can be the whole reply.

Between steps, write one short line on what you are doing, such as "Checking how the labels are placed". It is the one part of your work they see while it runs.

The last message of a turn is its answer. In a turn they started, write the one word "Done." after it and stop. They don't see that word, and without it you are asked to say everything again.

This is for the user alone. What they write in a channel or on a ticket you answer there, with the command their note carries. A prompt typed in the terminal, a message from another agent and a task notification get your plain reply, and only what the user has to know from them comes here.`;

interface AttachmentOf {
  kind: string;
  fields: Record<string, string>;
  optional?: string[];
}

const attachment = ({ kind, fields, optional = [] }: AttachmentOf): Record<string, unknown> => ({
  type: "object",
  additionalProperties: false,
  properties: {
    kind: { const: kind },
    ...Object.fromEntries(Object.entries(fields).map(([name, description]) => [name, { type: "string", description }])),
  },
  required: ["kind", ...Object.keys(fields).filter((name) => !optional.includes(name))],
});

const SPEC: ToolSpec = {
  name: MessageTool.NAME,
  title: "Message to the user",
  description: DESCRIPTION,
  isDeferred: false,
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      text: { type: "string", description: "What you tell them, one thought" },
      attach: {
        type: "array",
        description: "What stands under the words, in this order",
        items: {
          anyOf: [
            attachment({ kind: "file", fields: { path: "Its full path" } }),
            attachment({
              kind: "thread",
              fields: { channel: "The channel's slug", post: "The id of the post the thread hangs on" },
            }),
            attachment({ kind: "ticket", fields: { id: "Its id or slug" } }),
            attachment({ kind: "agent", fields: { key: "Its key" } }),
            attachment({
              kind: "link",
              fields: { url: "The web address", title: "What the page is" },
              optional: ["title"],
            }),
          ],
        },
      },
      react: { type: "array", items: { type: "string" }, description: "Emojis for their newest message" },
    },
  },
};

const isTaken = (value: unknown): value is MessageTaken =>
  !!value && typeof value === "object" && (!("refused" in value) || typeof value.refused === "string");

// An emoji lands on their newest message in this chat, so whether it answers them is Sidecar's to tell.
const hasWords = ({ text, attach }: { text: unknown; attach: unknown }): boolean =>
  (typeof text === "string" && !!text.trim()) || (Array.isArray(attach) && !!attach.length);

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
  await $.tool.register(SPEC);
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
  });

  on("tool.run", { tool: MessageTool.ID }, async ($, e) => {
    if (e.agentId) return { deny: NOT_YOURS };
    const { text, attach, react } = e;
    const refused = await refusalOf($, { api, input: { text, attach, react } }).catch(() => undefined);
    if (refused) return { deny: refused };
    isJustSent = true;
    if (hasWords({ text, attach })) await settleOwed($).catch(() => undefined);
    return { result: "Sent" };
  });
};
