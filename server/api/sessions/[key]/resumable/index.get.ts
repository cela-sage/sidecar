import z from "zod";
import { Resumable } from "~~/server/utils/conversation/process/resumable";
import { RESUME_SCOPES, type ResumableList } from "~~/shared/types/conversation/resumable";

const Query = z.object({
  scope: z.enum(RESUME_SCOPES).default("project"),
  query: z.string().default(""),
  from: z.coerce.number().int().min(0).default(0),
});

export default defineEventHandler(async (event): Promise<ResumableList> => {
  const asked = await getValidatedQuery(event, Query.parse);
  return Resumable.list({ key: getRouterParam(event, "key") || "", ...asked });
});
