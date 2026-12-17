import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Board } from "~~/server/utils/board/file";
import { BoardMarks } from "~~/server/utils/board/marks";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Worked } from "~~/server/utils/conversation/turn/work";
import type { BoardItem } from "~~/shared/types/board";

const Body = z.object({ status: z.enum(["pending", "in_progress", "completed"]) });

const DENIED = {
  gone: { statusCode: 404, message: "Claude Code took this item off the board" },
  busy: { statusCode: 409, message: "Claude is changing this item right now, so press again" },
};

export default defineEventHandler(async (event): Promise<{ item: BoardItem }> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  const id = getRouterParam(event, "id") || "";
  const body = Body.safeParse(await readBody(event));
  const sessionId = isKey(key) ? Worked.sessionIdOf(key) : undefined;
  if (!sessionId || !/^\d+$/.test(id) || !body.success) throw createError({ statusCode: 400 });
  const marked = await Board.mark({ sessionId, id, status: body.data.status });
  if ("deny" in marked) throw createError({ ...DENIED[marked.deny], data: { message: DENIED[marked.deny].message } });
  void BoardMarks.heard({ key, id, status: body.data.status });
  return marked;
});
