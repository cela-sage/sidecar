import type { ArtifactMeta } from "~~/shared/types/artifact";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Tasks } from "../workstream/look.ts";

/** `jobs` is a Project Lead's own room or Chief of Staff's, where each thread is a long job of a little one. */
export type RoomKind = "team" | "domain" | "jobs" | "other";

const of = (catalogue: ArtifactMeta[], slug?: string): RoomKind => {
  const meta = Tasks.withDomains(catalogue).find((one) => one.slug === slug);
  if (!meta) return "other";
  if (Workstreams.isDomain(meta.task)) return "domain";
  if (Workstreams.isRoom(meta.task)) return "jobs";
  return Workstreams.isTeam(meta.task) ? "team" : "other";
};

/** The room of Chief of Staff's long jobs, which is of no project. */
const isOfChief = (catalogue: ArtifactMeta[], slug: string): boolean => {
  const task = catalogue.find((one) => one.slug === slug)?.task;
  return !!task && Workstreams.isRoom(task) && !task.project;
};

export const ChannelKind = { isOfChief, of };
