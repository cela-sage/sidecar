import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { Param, ownRoute } from "~~/server/utils/route";
import type { PresenceChange } from "~~/shared/types/conversation/status";

export default ownRoute({ key: Param }, ({ key }): Promise<PresenceChange> => ClaudeRestarts.now(key));
