import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Body = z.object({
  body: z.string(),
  head: z.string().min(1),
  isAmend: z.boolean(),
  isPush: z.boolean(),
  subject: z.string().min(1),
  tree: z.string().min(1),
});

export default gitRoute({ body: Body }, ({ cwd, onChange, body }): Promise<GitLanding> =>
  GitTab.commit({ ...body, cwd, onChange }),
);
