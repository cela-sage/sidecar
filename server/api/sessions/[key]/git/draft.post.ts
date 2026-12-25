import z from "zod";
import { Git } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";
import { turnsOf } from "~~/server/utils/conversation/turn/receipts";

const Body = z.object({ turn: z.number().int().min(1).optional() });

export default gitRoute({ body: Body }, ({ cwd, key, body: { turn }, event }): ReturnType<typeof Git.draft> => {
  const abort = new AbortController();
  event.node.res.on("close", () => {
    if (!event.node.res.writableEnded) abort.abort();
  });
  const why = turn ? turnsOf({ key }).turns.find((one) => one.receipt.turn === turn)?.receipt.prompt : undefined;
  return Git.draft({ cwd, signal: abort.signal, why });
});
