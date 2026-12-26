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

export const IssueKind = ["claude", "folder", "limit", "offline", "worktree"] as const;
export type IssueKind = (typeof IssueKind)[number];

export interface IssueSpot {
  kind: IssueKind;
  /** The one thing something is wrong with, such as a path or a project's key. */
  about: string;
}

export interface Issue<Facts> extends IssueSpot {
  /** The id of the card the user answers it on. */
  card: string;
  /** The chat it was raised in, which may not have begun. */
  chat: string;
  at: number;
  /** What Sidecar knew as it was raised. */
  facts: Facts;
}

export interface IssueTelling {
  /** What it is about, as the log names it. */
  about: string;
  /** The project whose lead tells the user, or nothing where it is for Chief of Staff. */
  project?: string;
  text: string;
}

/** What the agent reads to write its message from, with the id its card takes, or the message itself where no agent can write. */
export type IssueWords = { words: (card: string) => string } | { script: Omit<Scripting, "card" | "project"> };

export type IssueRaising<Facts> = IssueSpot & IssueWords & { project?: string; facts: Facts };

export interface IssueReading<Facts> extends IssueSpot {
  schema: z.ZodType<Facts>;
}

export interface IssueOver extends IssueSpot {
  /** What its card says from now on, where nobody answered it. */
  line: string;
}

const KIND = "issue";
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

/** What Sidecar noticed reached who tells the user, so the user waits for its words though they asked for none. */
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

/** Has a Project Lead, or Chief of Staff for what is of no project, write to the user first about what Sidecar noticed, and hands back the chat it does so in. */
const tell = async ({ about, project, text: told }: IssueTelling): Promise<string | undefined> => {
  const lead = ProjectLeads.lasting(project);
  const text = `${told}\n\n${OWN_WORDS}`;
  if (!lead) return project ? undefined : begin(about, text);
  const sent = await deliver({ key: lead.key, text, isRaised: true });
  if (sent.delivered) return sent.session;
  console.error(`[issue] ${lead.key} did not hear about ${about}: ${sent.reason}`);
  return undefined;
};

/** Raises what is wrong with one thing, once until it is over. */
const raise = async <Facts>({ about, facts, kind, project, ...said }: IssueRaising<Facts>): Promise<void> => {
  const spot = { about, kind };
  if (read(spot)) return;
  const card = mintId(6);
  const where = filled({ project });
  if ("script" in said) {
    const chat = IssueScript.say({ ...said.script, ...where, card });
    return put({ ...spot, card, chat, at: Date.now(), facts });
  }
  await tries.run(keyOf(spot), async () => {
    const chat = await tell({ about: keyOf(spot), text: said.words(card), ...where });
    if (chat) put({ ...spot, card, chat, at: Date.now(), facts });
  });
};

/** The open issue with one thing, asked already and answered or not. */
const of = <Facts>({ schema, ...spot }: IssueReading<Facts>): Issue<Facts> | undefined => {
  const issue = read(spot);
  const facts = schema.safeParse(issue?.facts);
  return issue && facts.success ? { ...issue, facts: facts.data } : undefined;
};

const byCard = (card: string): Issue<unknown> | undefined =>
  Documents.all(KIND, Raised).find(({ value }) => value.card === card)?.value;

/** Keeps what is known now, for a card with the same id that asks again. */
const renew = <Facts>({ facts, ...spot }: IssueSpot & Pick<Issue<Facts>, "facts">): void => {
  const issue = read(spot);
  if (issue) put({ ...issue, facts });
};

/** Where its card is now, since what was raised in a chat that had not begun goes on in its first conversation. */
const chatOf = ({ chat }: Issue<unknown>): string =>
  Unsaid.is(chat) ? ProjectLeads.chatOf(Unsaid.projectOf(chat)) : chat;

/** Whether the user still has to answer, on a card that is there or on its way. */
const isWaiting = async (spot: IssueSpot): Promise<boolean> => {
  const issue = read(spot);
  if (!issue) return false;
  const isOpen = await PressClose.isOpen({ conversation: chatOf(issue), id: issue.card });
  return isOpen ?? Date.now() - issue.at < WRITES_MS;
};

/** Nothing is wrong with it any more, so its card closes by itself and the next issue with it is raised anew. */
const over = async ({ line, ...spot }: IssueOver): Promise<void> => {
  tries.clear(keyOf(spot));
  const issue = read(spot);
  if (!issue) return;
  Documents.drop(KIND, keyOf(spot));
  await PressClose.close({ conversation: chatOf(issue), id: issue.card, line });
};

export const Issues = { byCard, isWaiting, of, over, raise, reached, renew, say: IssueScript.say, tell };
