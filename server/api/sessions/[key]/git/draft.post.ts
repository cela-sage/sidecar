import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): ReturnType<typeof Git.draft> => {
  const abort = new AbortController();
  event.node.res.on("close", () => {
    if (!event.node.res.writableEnded) abort.abort();
  });
  return Git.draft(gitConversationOf(event).cwd, abort.signal);
});
