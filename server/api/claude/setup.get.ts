import { ClaudeInstaller } from "~~/server/utils/claude/installer";
import type { ClaudeSetup } from "~~/shared/types/claude";

export default defineEventHandler((): Promise<ClaudeSetup> => ClaudeInstaller.setup());
