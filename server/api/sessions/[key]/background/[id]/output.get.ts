import z from "zod";
import { AgentShells } from "~~/server/utils/conversation/process/agent-shell";
import { OutputNews } from "~~/server/utils/event/news/output";
import { Param, route } from "~~/server/utils/route";
import type { TaskOutput } from "~~/shared/types/conversation/background";

const Query = z.object({ from: z.coerce.number().int().nonnegative().default(0) });

// Watched before it is read, so a write in between is told of.
export default route({ key: Param, id: Param, query: Query }, ({ key, id, query }): TaskOutput => {
  OutputNews.next({ key, id });
  const output = AgentShells.outputOf({ key, id, ...query });
  if (output?.ending) OutputNews.drop({ key, id });
  if (!output) throw createError({ statusCode: 404, statusMessage: `no output for shell '${id}'` });
  return output;
});
