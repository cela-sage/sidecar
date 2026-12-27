import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { Compacted } from "~~/server/utils/usage/compacted";
import { route } from "~~/server/utils/route";
import { CompactionRules } from "~~/server/utils/team/compaction-rule";
import type { HookReply } from "~~/shared/types/claude";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({ input: ClaudeHook.input({ custom_instructions: z.string().nullish(), trigger: z.string() }) });

// Claude Code also works a summary out ahead of time, as an automatic one, so only one that was asked for shows as under way.
export default route({ body: Body }, async ({ body: { input } }): Promise<HookReply> => {
  const key = await ClaudeHook.agentOf(input);
  if (!key) return {};
  if (input.trigger === "manual") Compacted.show(key);
  return input.custom_instructions ? {} : filled({ output: CompactionRules.of(key).focus });
});
