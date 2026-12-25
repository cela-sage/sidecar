import type { GitLanding } from "~~/shared/types/git";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, onChange }): Promise<GitLanding> => GitTab.update({ cwd, onChange }));
