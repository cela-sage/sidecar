import { Git } from "~~/server/utils/git";
import { gitRoute } from "~~/server/utils/git/route";

export default gitRoute({}, ({ cwd }): Promise<void> => Git.closeLanding(cwd));
