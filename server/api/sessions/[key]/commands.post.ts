import { isKey } from "~~/server/utils/conversation/list/paths";
import { BoardMarks } from "~~/server/utils/board/marks";
import { SessionCommands } from "~~/server/utils/command";

export default defineEventHandler(async (event): Promise<{ heard: boolean }> => {
  const key = getRouterParam(event, "key") || "";
  const commands = SessionCommands.List.safeParse(await readBody(event));
  if (!isKey(key) || !commands.success) return { heard: false };
  SessionCommands.answer(key, commands.data);
  void BoardMarks.tell(key);
  return { heard: true };
});
