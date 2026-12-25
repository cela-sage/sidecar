import z from "zod";
import { Resumable } from "~~/server/utils/conversation/process/resumable";
import { Param, route } from "~~/server/utils/route";
import { RESUME_SCOPES, type ResumableList } from "~~/shared/types/conversation/resumable";

const Query = z.object({
  scope: z.enum(RESUME_SCOPES).default("project"),
  query: z.string().default(""),
  from: z.coerce.number().int().min(0).default(0),
});

export default route({ key: Param, query: Query }, ({ key, query }): Promise<ResumableList> =>
  Resumable.list({ key, ...query }),
);
