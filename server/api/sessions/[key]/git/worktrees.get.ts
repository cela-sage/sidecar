import type { GitTreeRow } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf, gitCrewOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitTreeRow[]> => {
  const { cwd, key } = gitConversationOf(event);
  return Git.trees(cwd, gitCrewOf(key));
});
