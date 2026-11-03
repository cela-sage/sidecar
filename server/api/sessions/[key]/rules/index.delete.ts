import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { OwnPage } from "~~/server/utils/own-page";
import { Rules } from "~~/server/utils/sessions/rules";
import { cwdOf } from "~~/server/utils/tree";
import type { PermissionRule } from "~~/shared/types/rules";
import { OwnerAsks } from "~~/shared/utils/owner-asks";

const Body = z.object({
  list: z.enum(["allow", "ask", "deny"]),
  place: z.enum(["user", "project", "local"]),
  rule: z.string().min(1),
});

export default defineEventHandler(async (event): Promise<{ at: number; rules: PermissionRule[] }> => {
  OwnPage.demand(event);
  const cwd = cwdOf(getRouterParam(event, "key") || "");
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
  const reason = OwnerAsks.ruleRemoved(body);
  if (reason) await Owner.confirm(reason);
  try {
    return { at: Rules.remove({ cwd, ...body }), rules: Rules.of(cwd) };
  } catch {
    throw createError({ statusCode: 422, statusMessage: "That settings file doesn't parse, so it stays as it was" });
  }
});
