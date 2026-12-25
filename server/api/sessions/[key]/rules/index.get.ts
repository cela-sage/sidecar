import { Rules } from "~~/server/utils/permission/rule";
import { cwdOf } from "~~/server/utils/file/tree";
import { Param, route } from "~~/server/utils/route";
import type { PermissionRule } from "~~/shared/types/permission";

export default route({ key: Param }, ({ key }): { rules: PermissionRule[] } => {
  const cwd = cwdOf(key);
  if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
  return { rules: Rules.of(cwd) };
});
