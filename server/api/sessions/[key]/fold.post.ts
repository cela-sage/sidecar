import z from "zod";
import { Folds } from "~~/server/utils/sessions/folds";
import { isKey } from "~~/server/utils/sessions/paths";

const Body = z.object({ id: z.string().min(1).max(200), isHidden: z.boolean() });

export default defineEventHandler(async (event): Promise<void> => {
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  const { id, isHidden } = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  Folds.set({ key, id, isHidden });
  setResponseStatus(event, 204);
});
