import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { BlockedAsk } from "~~/server/utils/permission/ask";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({
  input: ClaudeHook.input({ reason: z.string(), tool_input: z.unknown().optional(), tool_name: z.string() }),
});

export default route({ body: Body }, async ({ body: { input } }): Promise<HookReply> => {
  const { reason, tool_input, tool_name } = input;
  const key = await ClaudeHook.agentOf(input);
  if (key) await BlockedAsk.heard({ key, tool: tool_name, input: tool_input, reason });
  return {};
});
