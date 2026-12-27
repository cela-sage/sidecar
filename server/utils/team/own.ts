import type { Seat } from "../../../shared/types/conversation/status.ts";
import { Follows } from "../conversation/list/follow.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { Roles } from "../conversation/process/role.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Seating } from "./seating.ts";

const seatNow = (key: string): Seat | undefined => Seating.of(key) ?? Seating.of(TaskCaller.heldKey(key));

/** What a conversation sits on, or nothing for one the user started, which only a start or a clear under way can hide. */
const seatOf = async (key: string): Promise<Seat | undefined> => {
  const known = seatNow(key);
  if (known) return known;
  await Promise.allSettled([Follows.going(key), Roles.started(() => !!seatNow(key))]);
  return seatNow(key);
};

const demand = async (session: string): Promise<void> => {
  const key = keyOf(session);
  if (!(await seatOf(key))) throw TaskCaller.strangerOf(key);
};

export const OwnAgents = { demand, seatOf };
