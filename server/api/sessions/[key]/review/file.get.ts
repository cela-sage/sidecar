import z from "zod";
import type { ReviewFile } from "~~/shared/types/review";
import { ReviewShown } from "~~/server/utils/review/snapshot";

const Query = z.object({ path: z.string().startsWith("/") });

export default defineEventHandler(async (event): Promise<ReviewFile> => {
  const key = getRouterParam(event, "key") || "";
  const { path } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  const file = await ReviewShown.fileOf({ key, path });
  if (!file) throw createError({ statusCode: 404, statusMessage: "nothing to review there" });
  return file;
});
