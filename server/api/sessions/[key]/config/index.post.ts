import z from "zod";
import { Owner } from "~~/server/utils/owner";
import { OwnPage } from "~~/server/utils/own-page";
import { Config } from "~~/server/utils/sessions/config";
import type { ConfigChange } from "~~/shared/types/config";
import { OwnerAsks } from "~~/shared/utils/owner-asks";

const Body = z.object({
  key: z.string().min(1),
  value: z.union([z.boolean(), z.string(), z.number(), z.array(z.string())]),
});

export default defineEventHandler(async (event): Promise<ConfigChange> => {
  OwnPage.demand(event);
  const change = await readValidatedBody(event, (raw) => Body.parse(raw));
  const reason = OwnerAsks.config(change);
  if (reason) await Owner.confirm(reason);
  return Config.set(getRouterParam(event, "key") || "", change);
});
