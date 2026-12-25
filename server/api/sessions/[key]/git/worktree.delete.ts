import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ path: z.string().min(1) });

export default gitRoute({ body: Body }, ({ cwd, key, onChange, body: { path } }): Promise<GitLanding> =>
  GitTab.removeTree({
    crew: gitCrewOf(key),
    cwd,
    onChange,
    path,
  }),
);
