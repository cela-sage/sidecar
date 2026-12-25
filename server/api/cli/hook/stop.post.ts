import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { TurnStop } from "~~/server/utils/conversation/reach/stop";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({
  entrypoint: z.string().default(""),
  input: ClaudeHook.input({ background_tasks: z.unknown().optional(), stop_hook_active: z.boolean().default(false) }),
});

export default route({ body: Body }, ({ body: { entrypoint, input } }): HookReply =>
  TurnStop.hear({
    key: ClaudeHook.key(input),
    tasks: input.background_tasks ?? [],
    isAskedOn: input.stop_hook_active,
    isHeadless: entrypoint.startsWith("sdk-"),
  }),
);
