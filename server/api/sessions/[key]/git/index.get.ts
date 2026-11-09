import type { GitView } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitView> => Git.view(gitConversationOf(event).cwd));
