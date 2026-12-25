import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { Config } from "~~/server/utils/conversation/config/option";
import { Param, ownRoute } from "~~/server/utils/route";
import type { ConfigChange } from "~~/shared/types/conversation/config";
import { OwnerAsks } from "~~/shared/utils/owner";

const Body = z.object({
  key: z.string().min(1),
  value: z.union([z.boolean(), z.string(), z.number(), z.array(z.string())]),
});

export default ownRoute({ key: Param, body: Body }, async ({ key, body }): Promise<ConfigChange> => {
  const reason = OwnerAsks.config(body);
  if (reason) await Owner.confirm(reason);
  return Config.set(key, body);
});
