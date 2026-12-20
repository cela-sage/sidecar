import z from "zod";
import { Desk } from "~~/server/utils/desk";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { isKey } from "~~/server/utils/conversation/list/paths";

const Query = z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") });

export default defineEventHandler(async (event): Promise<{ cancelled: true }> => {
  OwnPage.demand(event);
  const { key } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  Desk.cancelLead(getRouterParam(event, "slug") ?? "", key);
  return { cancelled: true };
});
