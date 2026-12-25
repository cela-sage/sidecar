import z from "zod";
import { Param, route } from "~~/server/utils/route";
import { askBlank } from "~~/server/utils/side-question";
import type { AskClaudeReply } from "~~/shared/types/ask-claude";

// The newest twenty, the same window /btw replays, so a follow-up can lean on what was asked before.
const HISTORY_MAX = 20;

const Exchange = z.looseObject({ question: z.string(), response: z.string() });
const Body = z.object({
  question: z.string().trim().min(1),
  history: z
    .array(Exchange)
    .nullish()
    .transform((list) => (list ?? []).slice(-HISTORY_MAX)),
  path: z.string().min(1).optional().catch(undefined),
});

// A closed tab or a cancel drops the connection, which is the only signal the answer is no longer wanted.
export default route({ key: Param, body: Body }, ({ key, body, event }): Promise<AskClaudeReply> => {
  const abort = new AbortController();
  event.node.res.on("close", () => abort.abort());
  return askBlank({ key, ...body, signal: abort.signal });
});
