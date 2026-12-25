import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { GitRefName, gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ from: GitRefName.optional(), name: GitRefName });

export default gitRoute({ body: Body }, ({ cwd, onChange, body }): Promise<GitLanding> =>
  GitTab.createBranch({
    ...body,
    cwd,
    onChange,
  }),
);
