import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { Blocked } from "~~/server/utils/permission/blocked";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({
  input: ClaudeHook.input({ reason: z.string(), tool_input: z.unknown().optional(), tool_name: z.string() }),
});

export default route({ body: Body }, ({ body: { input } }): HookReply => {
  const { reason, tool_input, tool_name } = input;
  Blocked.heard({ key: ClaudeHook.key(input), tool: tool_name, input: tool_input, reason });
  return {};
});
