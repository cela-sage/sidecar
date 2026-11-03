import { Rules } from "~~/server/utils/sessions/rules";
import { cwdOf } from "~~/server/utils/tree";
import type { PermissionRule } from "~~/shared/types/rules";

export default defineEventHandler((event): { rules: PermissionRule[] } => {
  const cwd = cwdOf(getRouterParam(event, "key") || "");
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
  return { rules: Rules.of(cwd) };
});
