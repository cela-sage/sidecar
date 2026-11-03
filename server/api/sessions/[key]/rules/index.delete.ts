import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { OwnPage } from "~~/server/utils/own-page";
import { Rules } from "~~/server/utils/sessions/rules";
import { cwdOf } from "~~/server/utils/tree";
import type { PermissionRule } from "~~/shared/types/rules";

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
  if (body.list !== "allow") await Owner.confirm(`take the ${body.list} rule ${body.rule} out of your ${body.place} settings`);
  try {
    return { at: Rules.remove({ cwd, ...body }), rules: Rules.of(cwd) };
  } catch {
    throw createError({ statusCode: 422, statusMessage: "That settings file doesn't parse, so it stays as it was" });
  }
});
