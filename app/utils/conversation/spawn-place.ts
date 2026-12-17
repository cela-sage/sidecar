import type { SpawnWhere } from "../../../shared/types/conversation/spawn.ts";
import { Org, type OrgTree } from "../org/seat.ts";

const of = (tree: OrgTree, key: string): SpawnWhere => {
  const place = Org.placeOf(tree, key);
  if (!place) return {};
  const { row, group } = place;
  return { ...(row.slug ? { slug: row.slug } : {}), ...(group ? { project: group.project.key } : {}) };
};

export const SpawnPlace = { of };
