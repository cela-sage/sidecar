import type { GitLanding } from "~~/shared/types/git";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd }): Promise<GitLanding | undefined> => GitTab.checkAmend(cwd));
