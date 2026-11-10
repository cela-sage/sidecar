import type { GitLanding } from "~~/shared/types/git";
import * as Events from "~~/server/db/events";
import { Git } from "~~/server/utils/git";
import { gitConversationOf } from "~~/server/utils/git/route";

export default defineEventHandler((event): Promise<GitLanding> => {
  const { cwd, key } = gitConversationOf(event);
  return Git.update({ cwd, onChange: () => Events.publish({ topic: "git.changed", key, data: { key } }) });
});
