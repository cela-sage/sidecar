import type { TaskState } from "~~/shared/types/task";
import { Rows } from "./org/conversation.ts";
import { treeOf } from "./org/tree.ts";
import type { OrgConversation, OrgPlace, OrgTask, OrgTree } from "./org/types.ts";

export type {
  Mark,
  OrgConversation,
  OrgInput,
  OrgOrder,
  OrgPlace,
  OrgProject,
  OrgTask,
  OrgTree,
} from "./org/types.ts";

const { onlineOf, presenceOf } = Rows;

const placeOf = (tree: OrgTree, key: string): OrgPlace | undefined => {
  const is = (row: OrgConversation): boolean => row.key === key;
  for (const group of tree.projects) {
    const rows = [
      ...group.leads,
      ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
      ...group.conversations,
    ];
    const row = rows.find(is);
    if (row) return { row, group };
  }
  const row = [...tree.assistants, ...tree.unplaced].find(is);
  return row ? { row } : undefined;
};

const everyone = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.projects.flatMap((group) => [...group.leads, ...group.tasks.flatMap((one) => onlineOf(one.leads))]),
  ...tree.unplaced,
];

const mentionable = (tree: OrgTree, key: string): OrgConversation[] => {
  const group = placeOf(tree, key)?.group;
  const rows = group
    ? [...group.leads, ...group.tasks.flatMap((one) => onlineOf(one.leads)), ...group.conversations]
    : everyone(tree);
  return rows.filter((row) => row.key !== key);
};

const taskIn = (tree: OrgTree, slug: string): OrgTask | undefined =>
  tree.projects.flatMap((group) => [...group.tasks, ...group.archived]).find((one) => one.meta.slug === slug);

const statusOf = (tree: OrgTree, slug: string): TaskState | undefined => taskIn(tree, slug)?.status;

const conversationsOf = (tree: OrgTree): OrgConversation[] => [
  ...tree.assistants,
  ...tree.unplaced,
  ...tree.projects.flatMap((group) => [
    ...group.leads,
    ...[...group.tasks, ...group.archived].flatMap((one) => one.leads),
    ...group.conversations,
  ]),
];

const titles = (tree: OrgTree): Map<string, string> => {
  const keys = new Map<string, string | undefined>();
  for (const { key, title } of conversationsOf(tree)) {
    if (!keys.has(title)) keys.set(title, key);
    else if (keys.get(title) !== key) keys.set(title, undefined);
  }
  return new Map([...keys].flatMap(([title, key]) => (title && key ? [[title, key] as const] : [])));
};

export const Org = { everyone, mentionable, onlineOf, placeOf, presenceOf, statusOf, taskIn, titles, treeOf };
