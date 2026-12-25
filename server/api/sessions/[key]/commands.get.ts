import { isKey } from "~~/server/utils/conversation/list/paths";
import { SessionCommands } from "~~/server/utils/command";
import { Param, route } from "~~/server/utils/route";
import type { SessionCommand } from "~~/shared/types/command";

export default route({ key: Param }, ({ key }): SessionCommand[] => {
  if (!isKey(key)) return [];
  SessionCommands.refresh(key);
  return SessionCommands.held(key);
});
