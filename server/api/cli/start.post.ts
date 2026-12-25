import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { StartRules } from "~~/server/utils/rule/start";

const Body = z.object({ session: z.string().min(8), cwd: z.string(), source: z.string() });

export default route({ body: Body }, ({ body }): Promise<StartRules> => {
  const { session, cwd, source } = body;
  return StartRules.of({ key: keyOf(session), cwd, source });
});
