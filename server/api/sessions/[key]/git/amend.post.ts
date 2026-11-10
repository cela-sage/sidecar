import type { GitLanding } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler(
  (event): Promise<GitLanding | undefined> => Git.checkAmend(gitConversationOf(event).cwd),
);
