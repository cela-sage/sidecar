import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { TaskFiles } from "../workstream/file.ts";

const isNamed = (given: string, names: (string | undefined)[]): boolean =>
  names.some((name) => name?.toLowerCase() === given.toLowerCase());

const ticketOf = (given: string): TaskFile | undefined =>
  TaskFiles.all().find(
    ({ slug, task }) => Workstreams.isTicket(task) && isNamed(given, [slug, task.id, ...(task.was ?? [])]),
  );

const agentOf = (given: string): LiveSession | undefined => {
  const key = Moves.latest(given);
  return liveSessions({ scope: "live" }).find((one) => one.key === key || isNamed(given, [one.agent?.name]));
};

/** What an agent names in a message, by the id, slug, key or name it knows it by. */
export const Followed = { agentOf, ticketOf };
