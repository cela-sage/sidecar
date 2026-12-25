import type { GitBranchList } from "~~/shared/types/git/branch";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitBranchList> => GitTab.branches(cwd, gitCrewOf(key)));
