import type { SpawnWhere } from "../../shared/types/spawn.ts";
import { Org, type OrgTree } from "./org.ts";

// A row in a team carries the team's slug, and a row on a domain sits in its project.
const of = (tree: OrgTree, key: string): SpawnWhere => {
  const place = Org.placeOf(tree, key);
  if (!place) return {};
  const slug = place.row.slug;
  return { ...(slug ? { slug } : {}), ...(place.group ? { project: place.group.project.key } : {}) };
};

export const SpawnPlace = { of };
