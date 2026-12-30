import type { EngineInterface } from "claude-code";

import { Json } from "../lib/json";
import { ChannelTold } from "../shared/utils/channel/told";
import { ChannelTool } from "../shared/utils/channel/tool";
import { ask, type On } from "./ask";
import { tellBroken } from "./broken";

// A post answers once each one it names was reached, and waking one and waiting for its mod can take 105 seconds.
const ANSWER_MS = 120_000;
const REASON = "Talking in its channels is what Sidecar gives its agents these tools for";
const POST_UNHEARD =
  "Sidecar gave no answer, so your post may be up and still waking someone. Read the channel before you post it again.";
const REACT_UNHEARD =
  "Sidecar gave no answer, so your reaction may not be there. Send it again, which changes nothing if it is.";
const READ_UNHEARD =
  "Sidecar gave no answer, and what was new may count as read now. Read it again, with `whole` if nothing is new.";
const EMPTY = "Nothing to post: give it `text`, or a post and an emoji in `react`.";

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
  const asked = { api, answerMs: ANSWER_MS };

  on("tool.check", { tool: [ChannelTool.POST.ID, ChannelTool.READ.ID] }, async ($, e, next) => {
    const verdict = await next(e);
    return verdict.decision === "ask" && !e.agentId ? { decision: "allow", reason: REASON } : verdict;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.check", next }));

  on("tool.run", { tool: ChannelTool.POST.ID }, async ($, e) => {
    const { channel: given, text, thread, broadcast, finished, options } = e;
    const react = Json.record(e.react);
    const reacted =
      react && (await ask($, { ...asked, path: "channel/react", body: { ...react, given }, unheard: REACT_UNHEARD }));
    if (!Json.text(text)) return reacted ?? { deny: EMPTY };
    if (reacted && "deny" in reacted)
      return { deny: `The text was not posted, since the reaction failed: ${reacted.deny}` };
    const body = { given, text, thread, broadcast, finished, options };
    const posted = await ask($, { ...asked, path: "channel/post", body, unheard: POST_UNHEARD });
    if (!reacted) return posted;
    if ("deny" in posted) return { deny: `The reaction went through. The text: ${posted.deny}` };
    return { result: `${reacted.result}\n${posted.result}` };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));

  on("tool.run", { tool: ChannelTool.READ.ID }, async ($, e) => {
    const { channel: given, upto, whole } = e;
    const body = { given, upto, fresh: !upto && !whole };
    return ask($, { ...asked, path: "channel/read", body, unheard: READ_UNHEARD });
  }).catch(($, _e, next) => tellBroken($, { api, hook: "tool.run", next }));
};
