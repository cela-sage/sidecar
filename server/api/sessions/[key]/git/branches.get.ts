import type { GitBranchList } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf, gitCrewOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitBranchList> => {
  const { cwd, key } = gitConversationOf(event);
  return Git.branches(cwd, gitCrewOf(key));
});
