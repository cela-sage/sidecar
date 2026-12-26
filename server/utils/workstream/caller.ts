import { Refusal } from "../../../lib/refusal.ts";
import type { SaidBy } from "../../../shared/types/workstream/history.ts";
import type { Who } from "../../../shared/types/workstream/state.ts";
import type { LiveSession, Seat } from "../../../shared/types/conversation/status.ts";
import { filled } from "../../../shared/utils/filled.ts";
import type { Author } from "../channel/reach.ts";
import { Projects } from "../project/index.ts";
import { liveSessions, sessionOf } from "../conversation/list/index.ts";
import { Moves } from "../conversation/list/move.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { runningEntries } from "../conversation/list/registry.ts";
import { Domains } from "../project/domain.ts";
import { SidecarConfig } from "../../../lib/config.ts";

export interface Caller {
  who: Who;
  from?: string;
  key?: string;
  seat?: Seat;
  by?: SaidBy;
  proposedBy?: string;
}

const OWNER: Author = { by: "YOU", who: "YOU" };

const isOnline = ({ presence }: LiveSession): boolean => presence === "online";

const titleByKey = (key: string): string | undefined => {
  const session = sessionOf(key, "live");
  return session && isOnline(session) ? session.name : undefined;
};

const keyByTitle = (title: string): string | undefined =>
  liveSessions({ scope: "live" }).find((one) => one.name === title && isOnline(one))?.key;

const anyKeyByTitle = (title: string): string | undefined =>
  keyByTitle(title) ?? liveSessions({ scope: "live" }).find((one) => one.name === title)?.key;

// A new id has no title until its move lands, so the process acts under the id the server last followed it to.
const heldKey = (key: string): string => {
  const running = runningEntries().find((one) => keyOf(one.id) === key);
  const held = running && Moves.holds().get(running.pid);
  return held ? keyOf(held) : key;
};

// A model types every CLI call, so only no session is the user, a conversation with no role is UNSEATED and one nothing knows is refused.
const of = (session: string): Caller => {
  if (!session) return { who: "YOU" };
  const key = heldKey(Moves.latest(keyOf(session)));
  const found = sessionOf(key, "live");
  if (!found)
    throw new Refusal(
      `Sidecar knows no conversation ${key}, so it did nothing rather than act as ${SidecarConfig.user()}`,
      2,
    );
  const { seat } = found;
  return { who: seat?.role ?? "UNSEATED", ...filled({ from: found.name }), key, ...filled({ seat }) };
};

const seatless = (act: string): Refusal =>
  new Refusal(
    `this conversation has no seat, so it never acts as ${SidecarConfig.user()}, and ${act} is theirs to do from their own shell or Sidecar's page`,
    2,
  );

/** Lets only the user and Chief of Staff at what belongs to no project. */
const demandChief = (session: string, what: string): void => {
  const { who } = of(session);
  if (who === "YOU" || who === "EA") return;
  throw new Refusal(`${what} is ${SidecarConfig.user()}'s, and only Chief of Staff does it when they ask`, 2);
};

const author = (session: string): Author => {
  const { who, key } = of(session);
  return key ? { by: key, who } : OWNER;
};

const projectNamed = (given: string): string => {
  const hit = Projects.named(given);
  if (hit) return hit.key;
  const known = Projects.list()
    .map((one) => one.key)
    .join(", ");
  throw new Refusal(`no project '${given}'. One of: ${known}`, 2);
};

const seatedOf = ({ seat }: Pick<Caller, "seat">): string | undefined => seat?.project;

const channelOf = ({ seat }: Pick<Caller, "seat">, given?: string): string => {
  if (given) return given;
  if (seat?.team) return seat.team;
  const home = seat?.project && seat.domain ? Domains.named(seat.project, seat.domain) : undefined;
  if (home) return home.slug;
  throw new Refusal("your seat has no channel of its own, so name the one to ask in with --in <slug>", 2);
};

export interface CallerProjectOptions {
  caller: Pick<Caller, "who" | "seat">;
  asked?: string;
}

interface Outside {
  who: Who;
  seated: string;
  asked: string;
}

const outsideOf = ({ who, seated, asked }: Outside): string =>
  who === "PL"
    ? `a Project Lead answers for ${seated} only, so --project ${asked} is refused, and ${asked}'s own Project Lead takes it`
    : `you act inside ${seated} only, so --project ${asked} is refused`;

const projectOf = ({ caller, asked }: CallerProjectOptions): string | undefined => {
  const named = asked ? projectNamed(asked) : undefined;
  if (caller.who === "YOU" || caller.who === "EA" || caller.who === "UNSEATED") return named;
  const seated = seatedOf(caller);
  if (asked && named && seated && named !== seated) throw new Refusal(outsideOf({ who: caller.who, seated, asked }), 2);
  return seated;
};

export const TaskCaller = {
  anyKeyByTitle,
  author,
  channelOf,
  demandChief,
  keyByTitle,
  of,
  projectOf,
  seatedOf,
  seatless,
  titleByKey,
};
