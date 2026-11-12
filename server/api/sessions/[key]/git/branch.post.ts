import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { GitRefName, gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({ from: GitRefName.optional(), name: GitRefName });

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Git.createBranch({
    ...body,
    cwd,
    onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }),
  });
});
