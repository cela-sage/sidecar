import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { ownRoute } from "~~/server/utils/route";
import type { ClaudeState } from "~~/shared/types/claude";

export default ownRoute({}, (): Promise<ClaudeState> => ClaudeUpdate.check());
