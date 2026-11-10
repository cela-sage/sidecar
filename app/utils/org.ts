import type { TaskState } from "~~/shared/types/task";
import type { AgentCardInfo } from "./agent-icons.ts";
import { Rows } from "./org/conversation.ts";
import { treeOf } from "./org/tree.ts";
import type { OrgConversation, OrgPlace, OrgProject, OrgTask, OrgTree } from "./org/types.ts";

export type {
  Mark,
  OrgConversation,
  OrgDomain,
  OrgInput,
  OrgOrder,
  OrgPlace,
  OrgProject,
  OrgTask,
  OrgTree,
} from "./org/types.ts";

const { isForYou, onlineOf, openTasksOf, presenceOf, rowsOf, tasksOf } = Rows;

const placeOf = (tree: OrgTree, key: string): OrgPlace | undefined => {
  const is = (row: OrgConversation): boolean => row.key === key;
  for (const group of tree.projects) {
    const row = rowsOf(group).find(is);
    if (row) return { row, group };
  }
  const row = [...tree.assistants, ...tree.unplaced].find(is);
  return row ? { row } : undefined;
};

const reachableIn = (group: OrgProject): OrgConversation[] => [
  ...group.leads,
  ...group.strays,
  ...openTasksOf(group).flatMap((one) => onlineOf(one.leads)),
];

const everyone = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.projects.flatMap(reachableIn),
  ...tree.unplaced,
];

const mentionable = (tree: OrgTree, key: string): OrgConversation[] => {
  const group = placeOf(tree, key)?.group;
  const rows = group ? [...reachableIn(group), ...group.conversations] : everyone(tree);
  return rows.filter((row) => row.key !== key);
};

const taskIn = (tree: OrgTree, slug: string): OrgTask | undefined =>
  tree.projects.flatMap(tasksOf).find((one) => one.meta.slug === slug);

const statusOf = (tree: OrgTree, slug: string): TaskState | undefined => taskIn(tree, slug)?.status;

const cardOf = (tree: OrgTree, key: string): AgentCardInfo | undefined => {
  const place = placeOf(tree, key);
  if (!place) return undefined;
  const { row, group } = place;
  const team = row.slug ? taskIn(tree, row.slug)?.meta.title : undefined;
  return {
    key,
    name: row.agent?.name ?? row.name,
    work: row.work ?? row.name,
    mark: row.mark,
    ...(row.role ? { role: row.role } : {}),
    ...(group ? { project: group.project.name } : {}),
    ...(team ? { team } : {}),
  };
};

const conversationsOf = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.unplaced,
  ...tree.projects.flatMap(rowsOf),
];

const titles = (tree: OrgTree): Map<string, string> => {
  const keys = new Map<string, string | undefined>();
  for (const { key, title } of conversationsOf(tree)) {
    if (!keys.has(title)) keys.set(title, key);
    else if (keys.get(title) !== key) keys.set(title, undefined);
  }
  return new Map([...keys].flatMap(([title, key]) => (title && key ? [[title, key] as const] : [])));
};

export const Org = {
  cardOf,
  everyone,
  isForYou,
  mentionable,
  onlineOf,
  openTasksOf,
  placeOf,
  presenceOf,
  rowsOf,
  statusOf,
  taskIn,
  tasksOf,
  titles,
  treeOf,
};
