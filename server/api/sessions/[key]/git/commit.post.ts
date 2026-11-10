import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({
  body: z.string(),
  head: z.string().min(1),
  isAmend: z.boolean(),
  isPush: z.boolean(),
  subject: z.string().min(1),
  tree: z.string().min(1),
});

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Git.commit({ ...body, cwd, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
});
