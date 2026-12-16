import z from "zod";
import { Rules } from "~~/server/utils/permission/rule";
import { cwdOf } from "~~/server/utils/file/tree";
import type { RuleCheck } from "~~/shared/types/permission";

const Body = z.object({ command: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<RuleCheck> => {
  const key = getRouterParam(event, "key") || "";
  const cwd = cwdOf(key);
  const { command } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return cwd ? Rules.check({ key, cwd, command }) : { answered: false };
});
