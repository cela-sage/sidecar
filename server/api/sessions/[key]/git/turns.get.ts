import type { GitTurnGroup } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitTurnGroup[]> => Git.turns({ cwd, key }));
