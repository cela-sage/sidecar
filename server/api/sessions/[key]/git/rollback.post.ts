import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Body = z.object({
  from: z.string().min(1).optional(),
  hunk: z.object({ change: z.number().int().min(0), stamp: z.string().min(1) }).optional(),
  path: z.string().min(1),
});

export default gitRoute({ body: Body }, async ({ cwd, onChange, body }): Promise<GitLanding> => {
  const landing = await GitTab.rollback({ ...body, cwd });
  onChange();
  return landing;
});
