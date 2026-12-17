import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import type { ClaudeState } from "~~/shared/types/claude";

export default defineEventHandler((event): Promise<ClaudeState> => {
  OwnPage.demand(event);
  return ClaudeUpdate.check();
});
