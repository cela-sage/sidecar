import z from "zod";
import { Brief } from "~~/server/utils/brief";
import type { Brief as BriefShape } from "~~/shared/types/brief";

const Query = z.object({ since: z.iso.date().optional() });

export default defineEventHandler(async (event): Promise<BriefShape> => {
  const query = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return Brief.of(query.since ? { since: query.since } : {});
});
