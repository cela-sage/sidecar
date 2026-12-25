import { ClaudeUpdate } from "~~/server/utils/claude/update";
import type { Download } from "~~/shared/types/download";

export default defineEventHandler((): Promise<Download | undefined> => ClaudeUpdate.download());
