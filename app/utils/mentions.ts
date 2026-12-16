import type { AgentFace } from "../../shared/types/session.ts";
import type { Project, Role } from "../../shared/types/task.ts";
import { Handles, type RefKind } from "../../shared/utils/handles.ts";
import type { Mark, OrgConversation } from "./org.ts";
import { ShellBlock } from "./shell-block.ts";
import type { TaskMeta } from "./tasks.ts";
import { TicketBoard } from "./ticket/board.ts";

const SYMBOLS = ["@", "#", "!"] as const;
export type MentionSymbol = (typeof SYMBOLS)[number];

export interface Mention {
  start: number;
  end: number;
  kind: RefKind;
}

export interface Typed {
  text: string;
  caret: number;
}

export interface Picking {
  symbol: MentionSymbol;
  query: string;
}

export interface MentionRow {
  id: string;
  name: string;
  group: string;
  text: string;
  mark?: Mark;
  agent?: AgentFace;
  role?: Role;
  detail?: string;
}

export interface MentionSources {
  candidates: OrgConversation[];
  tickets: TaskMeta[];
}

export interface MentionOffer extends MentionSources, Picking {
  projects: Project[];
}

const PICKS_MAX = 30;
const TYPING = /(?:^|\s)([@#!])([^\s@#!]*)$/;
const TRIGGER = /[@#!][^\s@#!]*$/;
const WORD = /^[\p{L}\p{N}_-]+$/u;

const MENUS: Record<MentionSymbol, { label: string; none: string }> = {
  "@": { label: "Pick who to message", none: "Nobody here matches that." },
  "#": { label: "Pick a conversation", none: "No conversation matches that." },
  "!": { label: "Pick a ticket", none: "No ticket matches that." },
};

const isSymbol = (given?: string): given is MentionSymbol => SYMBOLS.some((one) => one === given);

const of = (text: string): Mention[] => Handles.refs(text).map(({ start, end, kind }) => ({ start, end, kind }));

// A ! opening a prompt with a shell is the shell's, so there a ticket is picked from the second word on.
const typing = ({ text, caret }: Typed, hasShell = true): Picking | undefined => {
  const hit = TYPING.exec(text.slice(0, caret));
  const symbol = hit?.[1];
  if (!hit || !isSymbol(symbol) || (hasShell && symbol === "!" && ShellBlock.isBang(text))) return undefined;
  return { symbol, query: hit[2] ?? "" };
};

const put = ({ text, caret }: Typed, mention: string): Typed => {
  const before = text.slice(0, caret).replace(TRIGGER, "");
  const token = `${mention} `;
  return { text: `${before}${token}${text.slice(caret)}`, caret: before.length + token.length };
};

// A name another candidate shares, or one that is no word, goes in as the key, which the server resolves too.
const handleOf = (row: OrgConversation, rivals: OrgConversation[]): string => {
  const name = row.agent?.name ?? "";
  const isClear = WORD.test(name) && !rivals.some((one) => one.key !== row.key && one.agent?.name === name);
  return isClear ? `@${name}` : `@${row.key}`;
};

interface Rowing {
  row: OrgConversation;
  text: string;
  group: string;
}

const rowOf = ({ row, text, group }: Rowing): MentionRow => ({
  id: row.key,
  name: row.agent?.name ?? row.title,
  group,
  text,
  mark: row.mark,
  ...(row.agent ? { agent: row.agent, role: row.role, detail: row.title } : {}),
});

const ticketRowOf = ({ slug, title, task }: TaskMeta): MentionRow => ({
  id: slug,
  name: title,
  group: TicketBoard.stateNameOf(task.state),
  text: `![${title.replace(/[[\]]/g, "")}] (${slug})`,
});

const byUpdate = (a: TaskMeta, b: TaskMeta): number => (b.updated ?? "").localeCompare(a.updated ?? "");

const ticketsByState = (tickets: TaskMeta[]): TaskMeta[] => {
  const fresh = tickets.toSorted(byUpdate).slice(0, PICKS_MAX);
  const columns = TicketBoard.columnsOf(fresh).flatMap((column) => column.tickets.toSorted(byUpdate));
  const rest = fresh
    .filter((one) => !columns.includes(one))
    .toSorted((a, b) => TicketBoard.stateNameOf(a.task.state).localeCompare(TicketBoard.stateNameOf(b.task.state)));
  return [...columns, ...rest];
};

const rowsOf = ({ symbol, query, candidates, tickets, projects }: MentionOffer): MentionRow[] => {
  const groupOf = (row: OrgConversation): string => projects.find((one) => one.key === row.project)?.token ?? "";
  const needle = query.toLowerCase();
  const fits = (...words: string[]): boolean => words.some((one) => one.toLowerCase().includes(needle));
  if (symbol === "!")
    return ticketsByState(tickets.filter((one) => fits(one.title, one.task.id ?? "", ...(one.task.was ?? [])))).map(
      ticketRowOf,
    );
  if (symbol === "#")
    return candidates
      .filter((one) => fits(one.title))
      .slice(0, PICKS_MAX)
      .map((one) => rowOf({ row: one, text: `#${one.title} (${one.key})`, group: groupOf(one) }));
  return candidates
    .filter((one) => one.agent && fits(one.title, one.agent.name))
    .slice(0, PICKS_MAX)
    .map((one) => rowOf({ row: one, text: handleOf(one, candidates), group: groupOf(one) }));
};

const canOffer = (symbol: MentionSymbol, { candidates, tickets }: MentionSources): boolean =>
  symbol === "!" ? !!tickets.length : !!candidates.length;

export const Mentions = { canOffer, menus: MENUS, of, put, rowsOf, typing };
