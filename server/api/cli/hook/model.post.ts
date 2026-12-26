import z from "zod";
import { ClaudeHook } from "~~/server/utils/claude/hook";
import { ModelPicks } from "~~/server/utils/model/pick";
import { route } from "~~/server/utils/route";
import type { HookReply } from "~~/shared/types/claude";

const Body = z.object({ input: ClaudeHook.input({}) });

// Sidecar's popover already warned about the re-read, and Claude Code's own confirm would wait in a terminal nobody has open.
export default route({ body: Body }, ({ body: { input } }): HookReply =>
  ModelPicks.isUnderWay(ClaudeHook.key(input))
    ? { output: { hookSpecificOutput: { hookEventName: "PreModelSwitch", permissionDecision: "allow" } } }
    : {},
);
