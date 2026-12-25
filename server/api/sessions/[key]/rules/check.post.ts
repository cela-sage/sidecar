import z from "zod";
import { Rules } from "~~/server/utils/permission/rule";
import { cwdOf } from "~~/server/utils/file/tree";
import { Param, route } from "~~/server/utils/route";
import type { RuleCheck } from "~~/shared/types/permission";

const Body = z.object({ command: z.string().trim().min(1) });

export default route({ key: Param, body: Body }, async ({ key, body: { command } }): Promise<RuleCheck> => {
  const cwd = cwdOf(key);
  return cwd ? Rules.check({ key, cwd, command }) : { answered: false };
});
