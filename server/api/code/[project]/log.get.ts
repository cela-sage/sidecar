import z from "zod";
import { CodeLog } from "~~/server/utils/code/log";
import { codeRoute } from "~~/server/utils/code/route";
import { GitSha, gitCrewOf } from "~~/server/utils/git/route";
import type { CodeLogPage } from "~~/shared/types/code";

const Named = z.string().min(1).optional();

const Query = z.object({
  author: Named,
  isAll: z.stringbool().optional(),
  maker: Named,
  path: Named,
  skip: z.coerce.number().int().min(0).optional(),
  text: Named,
  tip: z
    .union([GitSha, z.array(GitSha)])
    .default([])
    .transform((given) => [given].flat()),
});

export default codeRoute(
  { query: Query },
  ({ folder, key, query: { isAll, skip, tip, ...filter } }): Promise<CodeLogPage> =>
    CodeLog.page({ crew: gitCrewOf(key), filter, isAll, root: folder, skip, tips: tip }),
);
