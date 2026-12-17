import { isKey } from "~~/server/utils/conversation/list/paths";
import { SessionCommands } from "~~/server/utils/command";
import type { SessionCommand } from "~~/shared/types/command";

export default defineEventHandler((event): SessionCommand[] => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) return [];
  SessionCommands.refresh(key);
  return SessionCommands.held(key);
});
