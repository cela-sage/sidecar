import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { TurnStop } from "~~/server/utils/conversation/reach/stop";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({
  entrypoint: z.string().default(""),
  input: ClaudeHook.input({
    background_tasks: z.unknown().optional(),
    session_crons: z.unknown().optional(),
    stop_hook_active: z.boolean().default(false),
  }),
});

export default route({ body: Body }, async ({ body: { entrypoint, input } }): Promise<HookReply> => {
  const key = await ClaudeHook.agentOf(input);
  if (!key) return {};
  return TurnStop.hear({
    key,
    tasks: input.background_tasks ?? [],
    wakeups: input.session_crons ?? [],
    isAskedOn: input.stop_hook_active,
    isHeadless: entrypoint.startsWith("sdk-"),
  });
});
