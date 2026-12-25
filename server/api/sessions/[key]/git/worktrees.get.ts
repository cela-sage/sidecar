import type { GitTreeRow } from "~~/shared/types/git/tree";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitTreeRow[]> => GitTab.trees(cwd, gitCrewOf(key)));
