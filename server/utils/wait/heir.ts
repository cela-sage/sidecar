import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { liveSessions, sessionOf } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { ProjectLeads } from "../project/lead.ts";
import { Seating } from "../team/seating.ts";

const isSameSeat = (one: Seat, other: Seat): boolean =>
  one.role === other.role && one.project === other.project && one.domain === other.domain && one.team === other.team;

const successorOf = (seat: Seat): LiveSession | undefined => {
  const staying = liveSessions().filter(({ archived }) => !archived);
  const [next] = Seated.latestFirst(staying.filter((one) => isSameSeat(one.seat, seat)));
  return next ?? ProjectLeads.lasting(seat.project, staying);
};

const of = (given: string): string | undefined => {
  const key = Moves.latest(given);
  const seat = sessionOf(key) ? undefined : Seating.of(key);
  return seat && successorOf(seat)?.key;
};

export const WaitHeir = { of };
