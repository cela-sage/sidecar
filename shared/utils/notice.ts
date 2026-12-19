import type { Ask, AskType } from "../types/asks.ts";
import type { NoticeEarlier, NoticeEntry, NoticeLine } from "../types/notice.ts";
import type { LiveSession } from "../types/conversation/status.ts";
import type { Renamed } from "../types/workstream/state.ts";
import { Handles } from "./handles.ts";
import { Plain } from "./plain.ts";

const RAISE = "raise:";
const BELL: ReadonlySet<AskType> = new Set([
  "mention",
  "escalation",
  "hire",
  "finished",
  "update",
  "prompt",
  "dismiss",
]);

const raiseId = (post: string): string => `${RAISE}${post}`;
const postOf = (id: string): string | undefined => (id.startsWith(RAISE) ? id.slice(RAISE.length) : undefined);
const askId = (slug: string, thread: string): string => `ask:${slug}:${thread}`;
const finishedId = (slug: string, at: string): string => `finished:${slug}:${at}`;
const promptId = (key: string, since: number): string => `prompt:${key}:${since}`;

// An ask and a finished turn name their workstream inside their id, so a renamed workstream's keep their thread under the new slug.
const carriedId = (id: string, { from, to }: Renamed): string | undefined => {
  const pairs = [askId, finishedId].map((idOf) => [idOf(from, ""), idOf(to, "")] as const);
  const [was, now] = pairs.find(([one]) => id.startsWith(one)) ?? [];
  return was && now ? `${now}${id.slice(was.length)}` : undefined;
};
const updateId = (version: string): string => `claude:${version}`;
const questionId = (ref: string): string => `question:${ref}`;
const blockId = (id: string, at: number): string => `blocked:${id}:${at}`;
const stoppedId = (key: string, at: number): string => `stopped:${key}:${at}`;
const loginId = (key: string, since: number): string => `login:${key}:${since}`;

const whoOf = (from: string | undefined, sessions: LiveSession[]): string => {
  if (!from) return "An agent";
  const session = sessions.find((one) => one.key === from || one.name === from);
  if (session?.agent) return session.agent.name;
  return session?.name ?? from;
};

// Where a conversation works, as its seat says: its team or ticket, else its project, else its folder.
const whereOf = ({ seat, cwd }: LiveSession): string => {
  const work = seat?.team ?? seat?.ticket;
  if (work) return `#${work}`;
  return seat?.project ? `[${seat.project}]` : (cwd.split("/").filter(Boolean).at(-1) ?? cwd);
};

const placeOf = (ask: Ask, sessions: LiveSession[]): string => {
  if (ask.slug) return `#${ask.slug}`;
  if (ask.kind === "update") return "Update";
  const session = sessions.find((one) => one.key === ask.from);
  return session ? whereOf(session) : "";
};

const lineOf = (ask: Ask, sessions: LiveSession[]): NoticeLine => ({
  who: whoOf(ask.from, sessions),
  where: placeOf(ask, sessions),
  what: ask.what,
});

// The boss mention and the handles beside it say who the post is for, so a raise reads from the first word after them.
const raisedText = (text: string): string => {
  let cursor = 0;
  for (const { start, end } of Handles.of(text)) {
    if (!/^[\s,:]*$/u.test(text.slice(cursor, start))) break;
    cursor = end;
  }
  return Plain.of(text.slice(cursor).replace(/^[\s,:]+/u, ""));
};

const timeOf = (at: string): number => Date.parse(at) || 0;

const newestFirst = <T extends { at: string }>(rows: T[]): T[] => rows.toSorted((a, b) => timeOf(b.at) - timeOf(a.at));

const open = (asks: Ask[], sessions: LiveSession[]): NoticeEntry[] =>
  newestFirst(asks.filter((ask) => BELL.has(ask.kind))).map((ask) => ({ ask, ...lineOf(ask, sessions) }));

const earlier = (asks: Ask[], sessions: LiveSession[]): NoticeEarlier[] =>
  newestFirst(
    asks.flatMap((ask): NoticeEarlier[] => {
      const { outcome } = ask;
      if (!outcome || outcome.how === "read" || !BELL.has(ask.kind)) return [];
      return [
        {
          id: ask.id,
          at: outcome.at,
          how: outcome.how,
          who: whoOf(outcome.by ?? ask.from, sessions),
          where: placeOf(ask, sessions),
          what: outcome.text ?? ask.what,
        },
      ];
    }),
  );

export const Notices = {
  askId,
  carriedId,
  blockId,
  earlier,
  finishedId,
  lineOf,
  loginId,
  open,
  postOf,
  promptId,
  questionId,
  raiseId,
  raisedText,
  stoppedId,
  updateId,
  whereOf,
  whoOf,
};
