import { Role } from "../types/task.ts";

export interface RoleTitle {
  token: string;
  rest: string;
  role?: Role;
  words: string[];
}

const WORDY = /[\p{L}\p{N}]/u;

const SLUGGED: readonly Role[] = ["SL", "AL", "IC"];

const isRole = (word = ""): word is Role => Role.some((one) => one === word);

const isSlugged = (role?: Role): boolean => !!role && SLUGGED.includes(role);

// A title from before seats, `[<project>] <role> <slug> <subject>`, read for the one backfill and for old names on screen.
const parse = (name: string): RoleTitle | undefined => {
  const hit = /^\[([^\]]+)\]\s+(.+)$/.exec(name.trim());
  if (!hit?.[1] || !hit[2]) return undefined;
  const words = hit[2].split(/\s+/);
  return { token: hit[1], rest: hit[2], role: words.find(isRole), words };
};

const SUBJECT_WORDS = 5;

const subjectOf = (text: string): string =>
  text
    .split(/\s+/)
    .filter((word) => WORDY.test(word))
    .slice(0, SUBJECT_WORDS)
    .join(" ");

const wordAfterRole = ({ role, words }: RoleTitle): string | undefined =>
  role ? words[words.indexOf(role) + 1]?.toLowerCase() : undefined;

const tagOf = (role?: Role): Role | undefined => (role === "EA" ? undefined : role);

// The agent names its own conversation. A title from before seats opens with its project, role and work, which a row
// now shows from the seat, so only the subject after them is kept.
const shown = (name: string): string => {
  const title = parse(name);
  if (!title) return name;
  if (!title.role) return title.rest;
  const after = title.words.slice(title.words.indexOf(title.role) + 1);
  return (isSlugged(title.role) ? after.slice(1) : after).join(" ") || title.rest;
};

export const Titles = { parse, shown, subjectOf, tagOf, wordAfterRole };
