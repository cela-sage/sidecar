import type { IconName } from "@cela/design";
import { orderBy } from "es-toolkit";
import type { SessionCommand } from "../../shared/types/command.ts";
import type { AgentFace, AgentPresence } from "../../shared/types/conversation/status.ts";
import type { Role } from "../../shared/types/workstream/state.ts";
import { SlashCommand } from "../../shared/utils/command.ts";
import { Handles, type RefKind } from "../../shared/utils/handles.ts";
import { CommandOffer } from "./command/offer.ts";
import { Org, type OrgConversation, type OrgDomain } from "./org/seat.ts";
import { ShellBlock } from "./shell/block.ts";
import type { TaskMeta } from "./workstream/look.ts";

const SIGNS = ["@", "#", "!"] as const;
export type MentionSign = (typeof SIGNS)[number];
export type PickSign = MentionSign | "/";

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
  sign: PickSign;
  query: string;
}

export interface PromptPick {
  id: string;
  name: string;
  text: string;
  about?: string;
  agent?: AgentFace;
  /** The label over the first row of its kind. */
  group?: string;
  icon?: IconName;
  /** It is one whole message by itself, so Enter can send it. */
  isWhole?: boolean;
  presence?: AgentPresence;
  role?: Role;
}

export interface PickSources {
  candidates: OrgConversation[];
  commands: SessionCommand[];
  domains: OrgDomain[];
  /** Who sits in the channel being written to, whose names win there and who @all reaches. */
  members?: string[];
  seatOf: (key: string) => string;
  tickets: TaskMeta[];
}

const PICKS_MAX = 30;
const TYPING = /(?:^|\s)([@#!])([^\s@#!]*)$/;
const TRIGGER = /(?:^\/|[@#!])[^\s@#!/]*$/;
const WORD = /^[\p{L}\p{N}_-]+$/u;

const isSign = (given?: string): given is MentionSign => SIGNS.some((one) => one === given);

const of = (text: string): Mention[] => Handles.refs(text).map(({ start, end, kind }) => ({ start, end, kind }));

// A ! opening a prompt with a shell is the shell's, so there a ticket is picked from the second word on.
const typing = ({ text, caret }: Typed, hasShell = false): Picking | undefined => {
  const command = SlashCommand.typing(text);
  if (command) return { sign: "/", query: command.query };
  const [, sign, query = ""] = TYPING.exec(text.slice(0, caret)) ?? [];
  if (!isSign(sign) || (hasShell && sign === "!" && ShellBlock.isBang(text))) return undefined;
  return { sign, query };
};

const put = ({ text, caret }: Typed, picked: string): Typed => {
  const before = `${text.slice(0, caret).replace(TRIGGER, "")}${picked} `;
  return { text: `${before}${text.slice(caret)}`, caret: before.length };
};

const start = ({ text, caret }: Typed, sign: MentionSign): Typed => {
  const before = text.slice(0, caret);
  const opened = `${before}${before && !/\s$/.test(before) ? " " : ""}${sign}`;
  return { text: `${opened}${text.slice(caret)}`, caret: opened.length };
};

// A name someone else shares, or one that is no word, goes in as the key, which the server resolves too. In a channel a member's name is always the member's.
const handleOf = (row: OrgConversation, { candidates, members = [] }: PickSources): string => {
  const name = row.agent?.name ?? "";
  const isMember = members.includes(row.key);
  const isShared = candidates.some(
    (one) => one.key !== row.key && one.agent?.name === name && (!isMember || members.includes(one.key)),
  );
  return WORD.test(name) && !isShared ? `@${name}` : `@${row.key}`;
};

// The Chief of Staff is asked with ⌘K, so @ lists the agents who do the work.
const agentsOf = (sources: PickSources): PromptPick[] => [
  ...sources.candidates.flatMap((row) =>
    row.agent && row.role !== "EA"
      ? [
          {
            id: row.key,
            name: row.agent.name,
            text: handleOf(row, sources),
            about: sources.seatOf(row.key),
            agent: row.agent,
            presence: Org.presenceOf(row),
            role: row.role,
          },
        ]
      : [],
  ),
  ...(sources.members?.length
    ? [{ id: Handles.ALL, name: Handles.ALL, text: `@${Handles.ALL}`, about: "Everyone here", icon: "users" as const }]
    : []),
];

const teamsOf = ({ domains }: PickSources): PromptPick[] =>
  domains.flatMap((domain) =>
    domain.teams.map(({ meta }) => ({
      id: meta.slug,
      name: meta.title,
      text: `#${meta.slug}`,
      about: domain.meta.title,
      icon: "hash" as const,
    })),
  );

const ticketsOf = ({ tickets }: PickSources): PromptPick[] =>
  orderBy(tickets, [({ updated }) => updated ?? ""], ["desc"]).map(({ slug, title }) => ({
    id: slug,
    name: title,
    text: `![${title.replace(/[[\]]/g, "")}] (${slug})`,
    icon: "ticket" as const,
  }));

const LISTS: Record<MentionSign, (sources: PickSources) => PromptPick[]> = {
  "@": agentsOf,
  "#": teamsOf,
  "!": ticketsOf,
};

const picksOf = ({ sign, query }: Picking, sources: PickSources): PromptPick[] => {
  if (sign === "/")
    return CommandOffer.rows(sources.commands, query).map(({ command, group, name }) => ({
      id: name,
      name: `/${name}`,
      text: `/${name}`,
      about: command.about,
      group,
      isWhole: !command.needsWords,
    }));
  const needle = query.toLowerCase();
  return LISTS[sign](sources)
    .filter((one) => one.name.toLowerCase().includes(needle))
    .slice(0, PICKS_MAX);
};

const signsOf = (sources: PickSources): MentionSign[] => SIGNS.filter((sign) => LISTS[sign](sources).length);

export const Mentions = { of, picksOf, put, signsOf, start, typing };
