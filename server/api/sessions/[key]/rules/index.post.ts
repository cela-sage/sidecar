import z from "zod";
import { GlobalConfig } from "~~/server/utils/claude/global-config";
import { Owner } from "~~/server/utils/owner";
import { Rules } from "~~/server/utils/permission/rule";
import { cwdOf } from "~~/server/utils/file/tree";
import { Param, ownRoute } from "~~/server/utils/route";
import type { RulesSaid } from "~~/shared/api/permission";
import { OwnerAsks } from "~~/shared/utils/owner";
import { RuleSyntax } from "~~/shared/utils/permission";

const Body = z.object({
  at: z.number().int().nonnegative().optional(),
  list: z.enum(["allow", "ask", "deny"]),
  place: z.enum(["user", "project", "local"]),
  rule: z.string().trim().min(1),
});

export default ownRoute({ key: Param, body: Body }, async ({ key, body }): Promise<RulesSaid> => {
  const cwd = cwdOf(key);
  const problem = RuleSyntax.problemOf(body.rule);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
  if (problem) throw createError({ statusCode: 422, statusMessage: problem });
  const reason = typeof body.at === "number" ? OwnerAsks.ruleBack(body) : OwnerAsks.ruleAdded(body);
  if (reason) await Owner.confirm(reason);
  try {
    Rules.add({ cwd, ...body });
  } catch {
    throw createError({ statusCode: 422, statusMessage: "That settings file doesn't parse, so it stays as it was" });
  }
  return { rules: Rules.of(cwd), isAtNextWake: body.place === "user" && GlobalConfig.isWithout(key) };
});
