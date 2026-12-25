import z from "zod";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";
import { Receipts } from "~~/server/utils/conversation/receipts/turns";

const Body = z.object({ turn: z.number().int().min(1).optional() });

export default gitRoute({ body: Body }, ({ cwd, key, body: { turn }, event }): ReturnType<typeof GitTab.draft> => {
  const abort = new AbortController();
  event.node.res.on("close", () => {
    if (!event.node.res.writableEnded) abort.abort();
  });
  const why = turn ? Receipts.turnsOf(key).find((one) => one.receipt.turn === turn)?.receipt.prompt : undefined;
  return GitTab.draft({ cwd, signal: abort.signal, why });
});
