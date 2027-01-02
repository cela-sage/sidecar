import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { route } from "~~/server/utils/route";
import { Copies } from "~~/server/utils/rule/copy";
import { StartRules } from "~~/server/utils/rule/start";
import { SummaryFiling } from "~~/server/utils/conversation/compact/filing";
import type { HookReply } from "~~/shared/types/claude";

const Page = z.number().int().positive();
const Body = z.object({
  input: ClaudeHook.input({ source: z.string() }),
  page: Page,
  pages: Page,
});

// A copy counts as held only once the conversation has it, and a hook that gave up on this answer never hands it over.
export default route({ body: Body }, async ({ body: { input, page, pages }, event }): Promise<HookReply> => {
  const key = await ClaudeHook.agentOf(input);
  if (!key) return {};
  const { source } = input;
  if (source === "compact" && page === 1)
    void SummaryFiling.land(key).catch((error: unknown) => console.error(`[context] ${key} compacted unread`, error));
  if (page === 1) await StartRules.begin({ key, source });
  const told = await StartRules.page({ key, source, page, pages });
  if (!told || event.node.res.closed) return {};
  for (const one of told.seen) Copies.keep({ ...one, key });
  return { output: told.text };
});
