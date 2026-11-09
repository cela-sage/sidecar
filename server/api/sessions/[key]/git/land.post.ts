import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({ head: z.string().min(1) });

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const { head } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Git.land({ cwd, head, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
});
