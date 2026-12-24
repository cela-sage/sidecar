import type { ArtifactMeta } from "~~/shared/types/artifact";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Tasks } from "../workstream/look.ts";

export type RoomKind = "team" | "domain" | "other";

const of = (catalogue: ArtifactMeta[], slug?: string): RoomKind => {
  const meta = Tasks.withDomains(catalogue).find((one) => one.slug === slug);
  if (!meta) return "other";
  if (Workstreams.isDomain(meta.task)) return "domain";
  return Workstreams.isTeam(meta.task) ? "team" : "other";
};

export const ChannelKind = { of };
