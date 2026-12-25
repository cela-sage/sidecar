import z from "zod";
import type { ReviewFile } from "~~/shared/types/review";
import { ReviewShown } from "~~/server/utils/review/snapshot";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ path: z.string().startsWith("/") });

export default route({ key: Param, query: Query }, async ({ key, query: { path } }): Promise<ReviewFile> => {
  const file = await ReviewShown.fileOf({ key, path });
  if (!file) throw createError({ statusCode: 404, statusMessage: "nothing to review there" });
  return file;
});
