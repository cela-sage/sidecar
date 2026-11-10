import type { SpawnWhere } from "../../shared/types/spawn.ts";
import { Titles } from "../../shared/utils/titles.ts";
import { Org, type OrgPlace, type OrgTree } from "./org.ts";

// A Solution Lead sits with its project's leads, so its workstream comes off its title.
const slugOf = ({ row, group }: OrgPlace): string | undefined => {
  if (row.slug) return row.slug;
  const title = row.role === "SL" ? Titles.parse(row.title) : undefined;
  return title && group && Org.openTasksOf(group).find((one) => Titles.belongsTo(title, one.meta.slug))?.meta.slug;
};

const of = (tree: OrgTree, key: string): SpawnWhere => {
  const place = Org.placeOf(tree, key);
  if (!place) return {};
  const slug = slugOf(place);
  return { ...(slug ? { slug } : {}), ...(place.group ? { project: place.group.project.key } : {}) };
};

export const SpawnPlace = { of };
