import z from "zod";
import type { GitLanding } from "~~/shared/types/git/plan";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

const Body = z.object({ head: z.string().min(1) });

export default gitRoute({ body: Body }, ({ cwd, onChange, body: { head } }): Promise<GitLanding> =>
  GitTab.land({ cwd, head, onChange }),
);
