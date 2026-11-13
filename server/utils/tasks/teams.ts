import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import type { LiveSession } from "../../../shared/types/session.ts";
import type { LeadRole, TaskFile } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Members } from "../channels/members.ts";
import { TaskFiles } from "./file.ts";

export type CappedSeat = Extract<LeadRole, "IC" | "AL">;

export interface TeamCount {
  seat: CappedSeat;
  held: number;
  cap: number;
}

interface NoteInput {
  team: TaskFile;
  seat: CappedSeat;
  held: number;
}

const SOFT_CAP: Record<CappedSeat, number> = { IC: 3, AL: 1 };
const SEATS: CappedSeat[] = ["IC", "AL"];

const bySlug = (given: string): TaskFile => {
  const file = TaskFiles.open(given);
  if (Workstreams.isTeam(file.task)) return file;
  throw new Refusal(`${file.slug} is not a team`, 2);
};

const capOf = (seat: CappedSeat): number => SidecarConfig.read().softCap?.[seat] ?? SOFT_CAP[seat];

const isCapped = (role?: string): role is CappedSeat => role === "IC" || role === "AL";

export interface HeldByOptions {
  team: TaskFile;
  sessions: LiveSession[];
  seat: CappedSeat;
}

const heldBy = ({ team, sessions, seat }: HeldByOptions): number =>
  Members.derive({ sessions, slug: team.slug, isTeam: true }).filter((one) => one.role === seat).length;

const seatedIn = (team: TaskFile, sessions: LiveSession[]): LiveSession[] =>
  Members.derive({ sessions, slug: team.slug, isTeam: true }).flatMap((one) =>
    isCapped(one.role) ? [one.session] : [],
  );

const countsOf = (team: TaskFile, sessions: LiveSession[]): TeamCount[] =>
  SEATS.map((seat) => ({ seat, held: heldBy({ team, sessions, seat }), cap: capOf(seat) }));

const noteOf = ({ team, seat, held }: NoteInput): string | undefined => {
  const cap = capOf(seat);
  return held > cap ? `${held} ${seat}s on ${team.title}, over its soft cap of ${cap}` : undefined;
};

const inside = (from = ""): TaskFile | undefined => {
  const title = Titles.parse(from);
  if (!title || !Titles.isSlugged(title.role)) return undefined;
  return TaskFiles.all().find((one) => Workstreams.isTeam(one.task) && Titles.belongsTo(title, one.slug));
};

export const Teams = { bySlug, countsOf, heldBy, inside, isCapped, noteOf, seatedIn };
