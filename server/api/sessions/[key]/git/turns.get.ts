import type { GitTurnGroup } from "~~/shared/types/git";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitTurnGroup[]> => Git.turns(gitConversationOf(event)));
