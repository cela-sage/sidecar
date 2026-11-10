import z from "zod";
import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { GitRefName, gitConversationOf } from "~~/server/utils/git/route";

const Body = z.object({ name: GitRefName });

export default defineEventHandler(async (event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  const { name } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Git.switchBranch({ cwd, name, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
});
