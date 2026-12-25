import z from "zod";
import { AgentShells } from "~~/server/utils/conversation/process/agent-shell";
import { Param, route } from "~~/server/utils/route";
import type { TaskOutput } from "~~/shared/types/conversation/background";

const Query = z.object({ from: z.coerce.number().int().nonnegative().default(0) });

export default route({ key: Param, id: Param, query: Query }, ({ key, id, query }): TaskOutput => {
  const output = AgentShells.outputOf({ key, id, ...query });
  if (!output) throw createError({ statusCode: 404, statusMessage: `no output for shell '${id}'` });
  return output;
});
