import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { AgentNames } from "../conversation/reach/named.ts";
import { TaskFiles } from "../workstream/file.ts";

const isNamed = (given: string, names: (string | undefined)[]): boolean =>
  names.some((name) => name?.toLowerCase() === given.toLowerCase());

const ticketOf = (given: string): TaskFile | undefined =>
  TaskFiles.all().find(
    ({ slug, task }) => Workstreams.isTicket(task) && isNamed(given, [slug, task.id, ...(task.was ?? [])]),
  );

const agentOf = (given: string): LiveSession | undefined => {
  const sessions = liveSessions({ scope: "live" });
  const [found] = AgentNames.find(
    given,
    sessions.map(({ key, agent }) => ({ key, name: agent?.name })),
  );
  return sessions.find(({ key }) => key === found?.key);
};

/** What an agent names in a message, by the id, slug, key or name it knows it by. */
export const Followed = { agentOf, ticketOf };
