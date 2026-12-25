import z from "zod";
import type { GitTreeDetail } from "~~/shared/types/git/tree";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Query = z.object({ path: z.string().min(1) });

export default gitRoute({ query: Query }, ({ cwd, query: { path } }): Promise<GitTreeDetail> =>
  GitTab.treeDetail(cwd, path),
);
