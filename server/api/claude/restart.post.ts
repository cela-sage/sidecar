import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ownRoute } from "~~/server/utils/route";
import type { ClaudeState } from "~~/shared/types/claude";

export default ownRoute({}, (): ClaudeState => ClaudeRestarts.everyone());
