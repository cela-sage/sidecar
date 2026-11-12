import z from "zod";
import { Rules } from "~~/server/utils/sessions/rules";
import { cwdOf } from "~~/server/utils/tree";
import type { RuleCheck } from "~~/shared/types/rules";

const Body = z.object({ command: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<RuleCheck> => {
  const key = getRouterParam(event, "key") || "";
  const cwd = cwdOf(key);
  const { command } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return cwd ? Rules.check({ key, cwd, command }) : { answered: false };
});
