import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { StartRules } from "~~/server/utils/rule/start";

const Body = z.object({ session: z.string().min(8), cwd: z.string(), source: z.string() });

export default defineEventHandler(async (event): Promise<StartRules> => {
  const { session, cwd, source } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return StartRules.of({ key: keyOf(session), cwd, source });
});
