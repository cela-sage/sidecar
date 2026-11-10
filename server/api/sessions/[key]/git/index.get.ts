import type { GitView } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf, gitCrewOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitView> => {
  const { cwd, key } = gitConversationOf(event);
  return Git.view(cwd, gitCrewOf(key));
});
