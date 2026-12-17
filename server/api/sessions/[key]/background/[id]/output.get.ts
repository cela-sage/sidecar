import z from "zod";
import { AgentShells } from "~~/server/utils/conversation/process/agent-shell";
import type { TaskOutput } from "~~/shared/types/conversation/background";

const From = z.coerce.number().int().nonnegative().default(0);

export default defineEventHandler((event): TaskOutput => {
  const key = getRouterParam(event, "key") || "";
  const id = getRouterParam(event, "id") || "";
  const output = AgentShells.outputOf({ key, id, from: From.parse(getQuery(event).from) });
  if (!output) throw createError({ statusCode: 404, statusMessage: `no output for shell '${id}'` });
  return output;
});
