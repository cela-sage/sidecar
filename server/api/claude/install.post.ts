import { ClaudeInstaller } from "~~/server/utils/claude/installer";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import type { ClaudeSetup } from "~~/shared/types/claude";

export default defineEventHandler((event): Promise<ClaudeSetup> => {
  OwnPage.demand(event);
  return ClaudeInstaller.start();
});
