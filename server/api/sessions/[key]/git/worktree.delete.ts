import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf, gitCrewOf } from "~~/server/utils/git/route";

const Body = z.object({ path: z.string().min(1) });

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const { path } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Git.removeTree({
    crew: gitCrewOf(key),
    cwd,
    onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }),
    path,
  });
});
