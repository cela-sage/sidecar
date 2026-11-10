import { ClaudeUpdate } from "~~/server/utils/claude/update";
import type { ClaudeState } from "~~/shared/types/claude";

export default defineEventHandler((): ClaudeState => ClaudeUpdate.state());
