import type { GitLanding } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd }): Promise<GitLanding | undefined> => Git.checkAmend(cwd));
