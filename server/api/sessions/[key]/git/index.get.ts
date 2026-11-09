import type { GitView } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { conversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitView> => Git.view(conversationOf(event).cwd));
