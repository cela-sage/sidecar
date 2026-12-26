import type { ArtifactMeta } from "~~/shared/types/artifact";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Tasks } from "../workstream/look.ts";

/** `jobs` is the Project Lead's own room, where each thread is a long job of a little one. */
export type RoomKind = "team" | "domain" | "jobs" | "other";

const of = (catalogue: ArtifactMeta[], slug?: string): RoomKind => {
  const meta = Tasks.withDomains(catalogue).find((one) => one.slug === slug);
  if (!meta) return "other";
  if (Workstreams.isDomain(meta.task)) return "domain";
  if (Workstreams.isRoom(meta.task)) return "jobs";
  return Workstreams.isTeam(meta.task) ? "team" : "other";
};

export const ChannelKind = { of };
