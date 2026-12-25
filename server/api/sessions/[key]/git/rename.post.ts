import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { GitRefName, gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ name: GitRefName, to: GitRefName });

export default gitRoute({ body: Body }, ({ cwd, onChange, body }): Promise<GitLanding> =>
  GitTab.renameBranch({
    ...body,
    cwd,
    onChange,
  }),
);
