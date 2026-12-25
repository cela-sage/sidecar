import { BoardMarks } from "~~/server/utils/board/marks";
import { SessionCommands } from "~~/server/utils/command";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey, body: SessionCommands.List }, ({ key, body }): void => {
  SessionCommands.answer(key, body);
  void BoardMarks.tell(key);
});
