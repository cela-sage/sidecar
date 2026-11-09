import { Git } from "~~/server/utils/git";
import { conversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<void> => Git.fetch(conversationOf(event).cwd));
