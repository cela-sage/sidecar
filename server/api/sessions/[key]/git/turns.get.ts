import type { GitTurnGroup } from "~~/shared/types/git";
import { GitTab } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd, key }): Promise<GitTurnGroup[]> => GitTab.turns({ cwd, key }));
