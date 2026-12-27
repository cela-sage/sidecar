import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { PermissionDialog } from "~~/server/utils/permission/dialog";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({ input: ClaudeHook.input(PermissionDialog.asked), ref: z.uuid() });

export default route({ body: Body }, async ({ body: { input, ref }, event }): Promise<HookReply> => {
  const gone = new AbortController();
  event.node.res.once("close", () => gone.abort());
  const key = await ClaudeHook.agentOf(input);
  if (!key) return {};
  const asked = { key, ref: `permission-${ref}`, request: input, gone: gone.signal };
  const heard = await PermissionDialog.hear(asked);
  if (heard.kind === "waiting") return { isWaiting: true };
  if (heard.kind === "over") return {};
  return { output: { hookSpecificOutput: { hookEventName: "PermissionRequest", decision: heard.decision } } };
});
