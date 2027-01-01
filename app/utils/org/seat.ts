import type { Agent } from "@cela/design";
import type { TaskState } from "~~/shared/types/workstream/state";
import type { AgentCardInfo } from "./agent-icons.ts";
import { Rows } from "./conversation.ts";
import { treeOf } from "./tree.ts";
import type { Mark, OrgConversation, OrgPlace, OrgProject, OrgTask, OrgTree } from "./types.ts";

export type {
  Mark,
  OrgConversation,
  OrgDomain,
  OrgInput,
  OrgKept,
  OrgOrder,
  OrgPlace,
  OrgProject,
  OrgTask,
  OrgTree,
} from "./types.ts";

const { aroundOf, isActNow, isForYou, isLive, isNews, onlineOf, presenceOf, rowsOf, tasksOf } = Rows;

const faceStateOf = (mark: Mark): Agent.State => {
  if (isForYou(mark)) return "needs";
  if (mark === "working" || mark === "thinking") return mark;
  if (mark === "unseen") return "done";
  return mark === "failed" ? "error" : "idle";
};

const placeOf = (tree: OrgTree, key: string): OrgPlace | undefined => {
  const is = (row: OrgConversation): boolean => row.key === key;
  for (const group of tree.projects) {
    const row = rowsOf(group).find(is);
    if (row) return { row, group };
  }
  const row = tree.assistants.find(is);
  return row ? { row } : undefined;
};

const reachableIn = (group: OrgProject): OrgConversation[] => [
  ...group.domains.flatMap((one) => one.leads),
  ...tasksOf(group).flatMap((one) => aroundOf(one.leads)),
];

const everyone = (tree: OrgTree): OrgConversation[] => [...tree.assistants, ...tree.projects.flatMap(reachableIn)];

const mentionable = (tree: OrgTree, key: string): OrgConversation[] => {
  const group = placeOf(tree, key)?.group;
  const rows = group ? reachableIn(group) : everyone(tree);
  return rows.filter((row) => row.key !== key);
};

const taskIn = (tree: OrgTree, slug: string): OrgTask | undefined =>
  tree.projects.flatMap(tasksOf).find((one) => one.meta.slug === slug);

const statusOf = (tree: OrgTree, slug: string): TaskState | undefined => taskIn(tree, slug)?.status;

const domainOf = ({ domains }: OrgProject, key: string): string | undefined => {
  const is = (row: OrgConversation): boolean => row.key === key;
  const held = domains.filter((one) => one.leads.some(is) || one.teams.some((team) => team.leads.some(is)));
  if (held.length > 1 && held.length === domains.length) return "Every domain";
  return held.map((one) => one.meta.title).join(", ") || undefined;
};

export interface AboveOptions {
  key: string;
  leaving: string[];
  tree: OrgTree;
}

const aboveOf = ({ key, leaving, tree }: AboveOptions): string | undefined => {
  const group = placeOf(tree, key)?.group;
  const isIn = (rows: OrgConversation[]): boolean => rows.some((row) => row.key === key);
  const domain = group?.domains.find((one) => isIn(one.leads) || one.teams.some((team) => isIn(team.leads)));
  const team = domain?.teams.find((one) => isIn(one.leads));
  const leads = [
    ...(team?.leads.filter(({ role }) => role === "AL") ?? []),
    ...(domain?.leads.filter(({ role }) => role === "DL") ?? []),
    ...tree.assistants.filter(({ project }) => project === group?.project.key),
  ];
  return leads.find((row) => row.key !== key && !leaving.includes(row.key))?.key;
};

const cardOf = (tree: OrgTree, key: string): AgentCardInfo | undefined => {
  const place = placeOf(tree, key);
  if (!place) return undefined;
  const { row, group } = place;
  const team = row.slug ? taskIn(tree, row.slug)?.meta.title : undefined;
  const domain = group ? domainOf(group, key) : undefined;
  const home = group ?? tree.projects.find((one) => one.project.key === row.project);
  return {
    key,
    name: row.agent?.name ?? row.name,
    ...filled({ face: row.agent }),
    work: row.title,
    mark: row.mark,
    presence: row.presence,
    role: row.role,
    ...filled({ project: home?.project.name }),
    ...filled({ domain, team, step: row.doing }),
  };
};

const seatOf = (tree: OrgTree, key: string): string => {
  const { domain, project, role, team } = cardOf(tree, key) ?? {};
  if (role === "PL") return project ? `Leads ${project}` : "";
  if (role === "DL" && domain) return `Leads ${domain}`;
  if (role === "AL" && team) return `Leads # ${team}`;
  if (team) return `In # ${team}`;
  return domain ? `In ${domain}` : "";
};

const conversationsOf = (tree: OrgTree): OrgConversation[] => [...tree.assistants, ...tree.projects.flatMap(rowsOf)];

const keyOf = (tree: OrgTree, written: string): string | undefined => {
  if (placeOf(tree, written)) return written;
  const named = written.toLowerCase();
  const rows = conversationsOf(tree).filter((row) => (row.agent?.name ?? row.name).toLowerCase() === named);
  return rows.length === 1 ? rows[0]?.key : undefined;
};

const cardNamed = (tree: OrgTree, written: string): AgentCardInfo | undefined => {
  const key = keyOf(tree, written);
  return key ? cardOf(tree, key) : undefined;
};

const titles = (tree: OrgTree): Map<string, string> => {
  const keys = new Map<string, string | undefined>();
  for (const { key, title } of conversationsOf(tree)) {
    if (!keys.has(title)) keys.set(title, key);
    else if (keys.get(title) !== key) keys.set(title, undefined);
  }
  return new Map([...keys].flatMap(([title, key]) => (title && key ? [[title, key] as const] : [])));
};

export const Org = {
  aboveOf,
  aroundOf,
  cardNamed,
  cardOf,
  everyone,
  faceStateOf,
  isActNow,
  isLive,
  isNews,
  keyOf,
  mentionable,
  onlineOf,
  placeOf,
  presenceOf,
  rowsOf,
  seatOf,
  statusOf,
  taskIn,
  tasksOf,
  titles,
  treeOf,
};
