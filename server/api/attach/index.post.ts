import z from "zod";
import { DockTabs } from "~~/server/utils/dock";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Terminal } from "~~/server/utils/terminal";

const Body = z.object({ key: z.string().toLowerCase().refine(isKey, "a session's 8-hex key") });

export default defineEventHandler(async (event): Promise<{ sent: true }> => {
  const { key } = await readValidatedBody(event, (raw) => Body.parse(raw));
  await DockTabs.release(key);
  if (!Terminal.attach(key))
    throw createError({ statusCode: 409, statusMessage: "refused", message: "no Sidecar terminal is following" });
  return { sent: true };
});
