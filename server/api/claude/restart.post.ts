import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ownRoute } from "~~/server/utils/route";
import type { ClaudeState } from "~~/shared/types/claude";

/** Restarts everyone on the Claude Code that is installed, each agent once it is idle. */
export default ownRoute({}, (): ClaudeState => ClaudeRestarts.everyone());
