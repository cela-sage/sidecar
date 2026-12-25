import { ClaudeSetups } from "~~/server/utils/claude/setup";
import { ownRoute } from "~~/server/utils/route";
import type { ClaudeSetup } from "~~/shared/types/claude";

export default ownRoute({}, (): Promise<ClaudeSetup> => ClaudeSetups.install());
