import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<void> => Git.closeLanding(gitConversationOf(event).cwd));
