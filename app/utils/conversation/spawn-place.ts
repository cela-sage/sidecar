import type { SpawnWhere } from "../../../shared/types/conversation/spawn.ts";
import { Org, type OrgTree } from "../org/seat.ts";

const of = (tree: OrgTree, key: string): SpawnWhere => filled({ slug: Org.placeOf(tree, key)?.row.slug });

export const SpawnPlace = { of };
