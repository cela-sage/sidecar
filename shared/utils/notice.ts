import type { LiveSession } from "../types/conversation/status.ts";
import type { Renamed } from "../types/workstream/state.ts";
import { Handles } from "./handles.ts";
import { Plain } from "./plain.ts";

const RAISE = "raise:";
const raiseId = (post: string): string => `${RAISE}${post}`;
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
const setupId = (since: number): string => `setup:${since}`;
const loginId = (key: string, since: number): string => `login:${key}:${since}`;

// Where a conversation works, as its seat says: its team or ticket, else its project, else its folder.
const whereOf = ({ seat, cwd }: LiveSession): string => {
  const work = seat?.team ?? seat?.ticket;
  if (work) return `#${work}`;
  return seat?.project ? `[${seat.project}]` : (cwd.split("/").filter(Boolean).at(-1) ?? cwd);
};

// The @user mention and the handles beside it say who the post is for, so a raise reads from the first word after them.
const raisedWords = (text: string): string => {
  let cursor = 0;
  for (const { start, end } of Handles.of(text)) {
    if (!/^[\s,:]*$/u.test(text.slice(cursor, start))) break;
    cursor = end;
  }
  return text.slice(cursor).replace(/^[\s,:]+/u, "");
};

const raisedText = (text: string): string => Plain.of(raisedWords(text));

export const Notices = {
  askId,
  carriedId,
  blockId,
  finishedId,
  loginId,
  promptId,
  questionId,
  raiseId,
  raisedText,
  raisedWords,
  setupId,
  stoppedId,
  updateId,
  whereOf,
};
