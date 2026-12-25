import type { GitView } from "~~/shared/types/git/repo";
import { GitTab } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitView> => GitTab.view(cwd, gitCrewOf(key)));
