import type { GitBranchList } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitBranchList> => Git.branches(cwd, gitCrewOf(key)));
