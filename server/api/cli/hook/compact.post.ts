import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { Compacted } from "~~/server/utils/usage/compacted";
import { route } from "~~/server/utils/route";
import { CompactionRules } from "~~/server/utils/team/compaction-rule";
import { Seating } from "~~/server/utils/team/seating";
import type { HookReply } from "~~/shared/types/claude";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({ input: ClaudeHook.input({ trigger: z.string() }) });

// Claude Code also works a summary out ahead of time, as an automatic one, so only one that was asked for shows as under way.
export default route({ body: Body }, async ({ body: { input } }): Promise<HookReply> => {
  const key = await ClaudeHook.agentOf(input);
  if (!key) return {};
  if (input.trigger === "manual") Compacted.show(key);
  return filled({ output: CompactionRules.of(Seating.of(key)) });
});
