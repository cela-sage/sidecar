import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({
  from: z.string().min(1).optional(),
  hunk: z.object({ change: z.number().int().min(0), stamp: z.string().min(1) }).optional(),
  path: z.string().min(1),
});

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  const landing = await Git.rollback({ ...body, cwd });
  Events.publish({ topic: "git.changed", key, data: { key } });
  return landing;
});
