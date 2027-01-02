import { CodePulls } from "~~/server/utils/code/pulls";
import { codeRoute } from "~~/server/utils/code/route";
import type { CodePull } from "~~/shared/types/code";

// A Mac without gh, or one that is offline, shows its branches with no PR.
export default codeRoute({}, ({ folder }): Promise<CodePull[]> => CodePulls.of(folder).catch(() => []));
