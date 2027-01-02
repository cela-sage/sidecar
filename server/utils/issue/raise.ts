import z from "zod";
import { Pace } from "../../../lib/pace.ts";
import { Unsaid } from "../../../shared/utils/conversation/unsaid.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Documents } from "../../db/documents.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Owed } from "../conversation/reach/owed.ts";
import { ChatAsked } from "../notice/asked.ts";
import { IssueScript, type Scripting } from "./script.ts";
import { PressClose } from "../press/close.ts";
import { ProjectLeads } from "../project/lead.ts";

export const IssueKind = ["blocked", "claude", "folder", "limit", "offline", "worktree"] as const;
export type IssueKind = (typeof IssueKind)[number];

export interface IssueSpot {
  kind: IssueKind;
  about: string;
}

export interface Issue<Facts> extends IssueSpot {
  card: string;
  chat: string;
  at: number;
  facts: Facts;
}

export interface IssueTelling {
  about: string;
  project?: string;
  text: string;
}

export type IssueScripting = Omit<Scripting, "at" | "card" | "isGuarded" | "project">;

export type IssueWords = { words: (card: string) => string } | { script: IssueScripting };

export type IssueRaising<Facts> = IssueSpot & IssueWords & { project?: string; facts: Facts };

export type IssueRewording<Facts> = IssueSpot & { facts: Facts; script: IssueScripting };

export interface IssueReading<Facts> extends IssueSpot {
  schema: z.ZodType<Facts>;
}

export interface IssueOver extends IssueSpot {
  line: string;
  isTakenBack?: boolean;
}

const KIND = "issue";
const GUARDED: IssueKind[] = ["blocked"];
const RETRY_MS = 10 * 60_000;
const WRITES_MS = 2 * 60_000;
const OWN_WORDS = "Tell it as something you noticed yourself, and leave this note out of it.";

const Raised = z.object({
  kind: z.enum(IssueKind),
  about: z.string(),
  card: z.string(),
  chat: z.string(),
  at: z.number(),
  facts: z.unknown(),
}) satisfies z.ZodType<Issue<unknown>>;

const tries = Pace.tries(RETRY_MS);

const keyOf = ({ kind, about }: IssueSpot): string => `${kind}:${about}`;

const read = (spot: IssueSpot): Issue<unknown> | undefined =>
  Documents.get({ kind: KIND, key: keyOf(spot), schema: Raised });

const put = (issue: Issue<unknown>): void => Documents.put({ kind: KIND, key: keyOf(issue), value: issue });

const reached = (key: string, text: string): void => {
  Owed.owe(key, { at: Date.now(), text, isNote: false, isRaised: true });
  ChatAsked.first(key);
};

const begin = async (about: string, text: string): Promise<string | undefined> => {
  const begun = await ProjectLeads.raise(text);
  if (!begun.started) {
    console.error(`[issue] Chief of Staff did not start for ${about}: ${begun.reason}`);
    return undefined;
  }
  if (begun.key) reached(begun.key, text);
  return begun.key;
};

const tell = async ({ about, project, text: told }: IssueTelling): Promise<string | undefined> => {
  const lead = ProjectLeads.lasting(project);
  const text = `${told}\n\n${OWN_WORDS}`;
  if (!lead) return project ? undefined : begin(about, text);
  const sent = await deliver({ key: lead.key, text, isRaised: true });
  if (sent.delivered) return sent.session;
  console.error(`[issue] ${lead.key} did not hear about ${about}: ${sent.reason}`);
  return undefined;
};

const raise = async <Facts>({ about, facts, kind, project, ...said }: IssueRaising<Facts>): Promise<void> => {
  const spot = { about, kind };
  if (read(spot)) return;
  const card = mintId(6);
  const where = filled({ project });
  if ("script" in said) {
    const at = Date.now();
    const chat = IssueScript.say({ ...said.script, ...where, at, card, isGuarded: GUARDED.includes(kind) });
    return put({ ...spot, card, chat, at, facts });
  }
  await tries.run(keyOf(spot), async () => {
    const chat = await tell({ about: keyOf(spot), text: said.words(card), ...where });
    if (chat) put({ ...spot, card, chat, at: Date.now(), facts });
  });
};

const of = <Facts>({ schema, ...spot }: IssueReading<Facts>): Issue<Facts> | undefined => {
  const issue = read(spot);
  const facts = schema.safeParse(issue?.facts);
  return issue && facts.success ? { ...issue, facts: facts.data } : undefined;
};

const all = <Facts>({ kind, schema }: Omit<IssueReading<Facts>, "about">): Issue<Facts>[] =>
  Documents.all(KIND, Raised).flatMap(({ value }) => {
    const facts = schema.safeParse(value.facts);
    return value.kind === kind && facts.success ? [{ ...value, facts: facts.data }] : [];
  });

const byCard = (card: string): Issue<unknown> | undefined =>
  Documents.all(KIND, Raised).find(({ value }) => value.card === card)?.value;

/** One that lets an agent do what it was stopped at, so it is answered only where the Mac is unlocked. */
const isGuarded = (card: string): boolean => {
  const issue = byCard(card);
  return !!issue && GUARDED.includes(issue.kind);
};

const renew = <Facts>({ facts, ...spot }: IssueSpot & Pick<Issue<Facts>, "facts">): void => {
  const issue = read(spot);
  if (issue) put({ ...issue, facts });
};

const chatOf = ({ chat }: Issue<unknown>): string =>
  Unsaid.is(chat) ? ProjectLeads.chatOf(Unsaid.projectOf(chat)) : chat;

const isWaiting = async (spot: IssueSpot): Promise<boolean> => {
  const issue = read(spot);
  if (!issue) return false;
  const isOpen = await PressClose.isOpen({ conversation: chatOf(issue), id: issue.card });
  return isOpen ?? Date.now() - issue.at < WRITES_MS;
};

const reword = async <Facts>({ facts, script, ...spot }: IssueRewording<Facts>): Promise<void> => {
  const issue = read(spot);
  if (!issue) return;
  const chat = chatOf(issue);
  if ((await PressClose.isOpen({ conversation: chat, id: issue.card })) === false) return;
  put({ ...issue, facts });
  IssueScript.reword({ ...script, card: issue.card, chat });
};

const answered = (spot: IssueSpot): void => {
  tries.clear(keyOf(spot));
  Documents.drop(KIND, keyOf(spot));
};

const over = async ({ isTakenBack = false, line, ...spot }: IssueOver): Promise<void> => {
  const issue = read(spot);
  answered(spot);
  if (!issue) return;
  await PressClose.close({ conversation: chatOf(issue), id: issue.card, line });
  if (isTakenBack) IssueScript.unsay({ at: issue.at, chat: chatOf(issue) });
};

export const Issues = {
  all,
  answered,
  byCard,
  isGuarded,
  isWaiting,
  of,
  over,
  raise,
  reached,
  renew,
  reword,
  say: IssueScript.say,
  tell,
};
