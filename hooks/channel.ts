import type { EngineInterface, Register } from "claude-code";

import { Json } from "../lib/json";
import { ChannelTold } from "../shared/utils/channel/told";
import { ChannelTool } from "../shared/utils/channel/tool";
import { type Forwarded, reach } from "./forward";

type On = Parameters<Register>[0];

type Answer = { result: string } | { deny: string };

interface Ask extends Pick<Forwarded, "path" | "body"> {
  api: string;
  /** What the agent does next where no answer came, though Sidecar may have done it. */
  unheard?: string;
}

// The wait spends the hook's own time, and a post needs all a request may take while it wakes someone.
const WAITS = { waitMs: 8000, answerMs: 30_000 };
const REASON = "Talking in its channels is what Sidecar gives its agents these tools for";
const DOWN = "Sidecar is not running or is restarting, so nothing happened. Try again in a minute.";
const UNHEARD = "Sidecar gave no answer in 30 seconds. Try again.";
const POST_UNHEARD =
  "Sidecar gave no answer in 30 seconds, so your post may be up and still waking someone. Read the channel before you post it again.";
const EMPTY = "Nothing to post: give it `text`, or a post and an emoji in `react`.";

async function ask($: EngineInterface, { api, path, body, unheard = UNHEARD }: Ask): Promise<Answer> {
  const session = await $.session.id();
  const reply = await reach($, { api, path, body: { ...body, session }, ...WAITS });
  if (reply === "refused") return { deny: DOWN };
  if (!reply) return { deny: unheard };
  const said = Json.recordOf(reply.text);
  const text = reply.ok ? Json.text(said?.text) : undefined;
  if (text) return { result: text };
  return { deny: Json.text(said?.message) ?? `Sidecar answered ${reply.status} and gave no reason.` };
}

/** Gives a conversation the tools its agent talks in channels with, before its first turn. */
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

/** The server refuses whoever is not in the channel, so only a subagent's call still meets the usual question. */
export const registerChannel = (on: On, api: string): void => {
  on("tool.check", { tool: [ChannelTool.POST.ID, ChannelTool.READ.ID] }, async ($, e, next) => {
    const verdict = await next(e);
    return verdict.decision === "ask" && !e.agentId ? { decision: "allow", reason: REASON } : verdict;
  });

  on("tool.run", { tool: ChannelTool.POST.ID }, async ($, e) => {
    const { channel: given, text, thread, broadcast, finished, options } = e;
    const react = Json.record(e.react);
    const reacted = react && (await ask($, { api, path: "channel/react", body: { ...react, given } }));
    if (!Json.text(text) || (reacted && "deny" in reacted)) return reacted ?? { deny: EMPTY };
    const body = { given, text, thread, broadcast, finished, options };
    const posted = await ask($, { api, path: "channel/post", body, unheard: POST_UNHEARD });
    return reacted && "result" in posted ? { result: `${reacted.result}\n${posted.result}` } : posted;
  });

  on("tool.run", { tool: ChannelTool.READ.ID }, async ($, e) => {
    const { channel: given, upto, whole } = e;
    return ask($, { api, path: "channel/read", body: { given, upto, fresh: !upto && !whole } });
  });
};
