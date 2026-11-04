import z from "zod";
import { ChannelOffline } from "~~/server/utils/channels/offline";
import { OwnPage } from "~~/server/utils/own-page";
import { isKey } from "~~/server/utils/sessions/paths";

const Body = z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") });

export default defineEventHandler(async (event): Promise<{ isKept: boolean }> => {
  OwnPage.demand(event);
  const { key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return { isKept: ChannelOffline.keep(key) };
});
