import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { Rules } from "~~/server/utils/sessions/rules";
import { cwdOf } from "~~/server/utils/tree";
import type { PermissionRule } from "~~/shared/types/rules";
import { RuleSyntax } from "~~/shared/utils/rule-syntax";

const Body = z.object({
  at: z.number().int().nonnegative().optional(),
  list: z.enum(["allow", "ask", "deny"]),
  place: z.enum(["user", "project", "local"]),
  rule: z.string().trim().min(1),
});

export default defineEventHandler(async (event): Promise<{ rules: PermissionRule[] }> => {
  OwnPage.demand(event);
  const cwd = cwdOf(getRouterParam(event, "key") || "");
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  const problem = RuleSyntax.problemOf(body.rule);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
  if (problem) throw createError({ statusCode: 422, statusMessage: problem });
  try {
    Rules.add({ cwd, ...body });
  } catch {
    throw createError({ statusCode: 422, statusMessage: "That settings file doesn't parse, so it stays as it was" });
  }
  return { rules: Rules.of(cwd) };
});
