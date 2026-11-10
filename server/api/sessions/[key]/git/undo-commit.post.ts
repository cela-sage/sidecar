import z from "zod";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({ head: z.string().min(1) });

export default defineEventHandler(async (event): Promise<{ body: string; subject: string }> => {
  const { cwd, key } = gitConversationOf(event);
  const { head } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const message = await Git.undoCommit(cwd, head);
  Events.publish({ topic: "git.changed", key, data: { key } });
  return message;
});
