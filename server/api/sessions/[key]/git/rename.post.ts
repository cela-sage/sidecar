import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { GitRefName, gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ name: GitRefName, to: GitRefName });

export default gitRoute({ body: Body }, ({ cwd, onChange, body }): Promise<GitLanding> =>
  Git.renameBranch({
    ...body,
    cwd,
    onChange,
  }),
);
