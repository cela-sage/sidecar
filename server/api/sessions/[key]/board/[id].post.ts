import z from "zod";
import { Board } from "~~/server/utils/board/file";
import { BoardMarks } from "~~/server/utils/board/marks";
import { Worked } from "~~/server/utils/conversation/worked/turns";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";
import type { BoardItem } from "~~/shared/types/board";

const Body = z.object({ status: z.enum(["pending", "in_progress", "completed"]) });

const DENIED = {
  gone: { statusCode: 404, message: "Claude Code took this item off the board" },
  busy: { statusCode: 409, message: "Claude is changing this item right now, so press again" },
};

export default ownRoute(
  { key: SessionKey, id: Param, body: Body },
  async ({ key, id, body: { status } }): Promise<{ item: BoardItem }> => {
    const sessionId = Worked.sessionIdOf(key);
    if (!sessionId || !/^\d+$/.test(id)) throw createError({ statusCode: 400 });
    const marked = await Board.mark({ sessionId, id, status });
    if ("deny" in marked) throw createError({ ...DENIED[marked.deny], data: { message: DENIED[marked.deny].message } });
    void BoardMarks.heard({ key, id, status });
    return marked;
  },
);
