import { ClaudeSetups } from "~~/server/utils/claude/setup";
import type { ClaudeSetup } from "~~/shared/types/claude";

export default defineEventHandler((): Promise<ClaudeSetup> => ClaudeSetups.state());
