import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler(async (event): Promise<void> => {
  const { cwd, key } = gitConversationOf(event);
  await Git.undo(cwd);
  Events.publish({ topic: "git.changed", key, data: { key } });
});
