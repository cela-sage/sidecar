import type { GitView } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitCrewOf, gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitView> => Git.view(cwd, gitCrewOf(key)));
