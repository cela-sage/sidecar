import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { Rules } from "~~/server/utils/permission/rule";
import { cwdOf } from "~~/server/utils/file/tree";
import { Param, ownRoute } from "~~/server/utils/route";
import type { PermissionRule } from "~~/shared/types/permission";
import { OwnerAsks } from "~~/shared/utils/owner";

const Body = z.object({
  list: z.enum(["allow", "ask", "deny"]),
  place: z.enum(["user", "project", "local"]),
  rule: z.string().min(1),
});

export default ownRoute(
  { key: Param, body: Body },
  async ({ key, body }): Promise<{ at: number; rules: PermissionRule[] }> => {
    const cwd = cwdOf(key);
    if (!cwd) throw createError({ statusCode: 404, statusMessage: "This conversation has no folder" });
    const reason = OwnerAsks.ruleRemoved(body);
    if (reason) await Owner.confirm(reason);
    try {
      return { at: Rules.remove({ cwd, ...body }), rules: Rules.of(cwd) };
    } catch {
      throw createError({ statusCode: 422, statusMessage: "That settings file doesn't parse, so it stays as it was" });
    }
  },
);
