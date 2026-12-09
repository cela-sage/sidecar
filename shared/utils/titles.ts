import { Role, type LeadRole } from "../types/task.ts";

export interface RoleTitle {
  token: string;
  rest: string;
  role?: Role;
  words: string[];
}

export interface ProjectTitle {
  was: string;
  token: string;
}

export interface Ticketed {
  slug: string;
  task: { id?: string; was?: readonly string[] };
}

export interface LeadTitle extends ProjectTitle {
  slug: string;
  role?: LeadRole;
}

interface Parts {
  head: string[];
  subject: string[];
}

const MONTH = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$/;
const DAY = /^([1-9]|[12][0-9]|3[01])$/;
const TICKET = /^[A-Z][A-Z0-9]*-\d+$/;
const WORDY = /[\p{L}\p{N}]/u;

const SLUGGED: readonly Role[] = ["SL", "AL", "IC"];

const isRole = (word = ""): word is Role => Role.some((one) => one === word);

const isSlugged = (role?: Role): boolean => !!role && SLUGGED.includes(role);

const parse = (name: string): RoleTitle | undefined => {
  const hit = /^\[([^\]]+)\]\s+(.+)$/.exec(name.trim());
  if (!hit?.[1] || !hit[2]) return undefined;
  const words = hit[2].split(/\s+/);
  return { token: hit[1], rest: hit[2], role: words.find(isRole), words };
};

// The ticket before the role token, or the slug after it, names the task, the way the title rule writes it.
const namesOf = (ticket: string | Ticketed): string[] => {
  if (typeof ticket === "string") return [ticket.toLowerCase()];
  const { slug, task } = ticket;
  return [slug, task.id, ...(task.was ?? [])].flatMap((one) => (one ? one.toLowerCase() : []));
};

const belongsTo = (title: RoleTitle, ticket: string | Ticketed): boolean => {
  if (!title.role) return false;
  const names = namesOf(ticket);
  const at = title.words.indexOf(title.role);
  return title.words.slice(0, at + 2).some((word) => names.includes(word.toLowerCase()));
};

const partsOf = ({ was, token }: ProjectTitle): Parts => {
  const title = parse(was);
  const words = (title?.words ?? was.split(/\s+/)).filter((word) => WORDY.test(word));
  const date = MONTH.test(words[0] ?? "") && DAY.test(words[1] ?? "") ? words.splice(0, 2) : [];
  const tickets: string[] = [];
  while (TICKET.test(words[0] ?? "")) tickets.push(...words.splice(0, 1));
  const [first] = words;
  if (isRole(first)) words.splice(0, SLUGGED.includes(first) && words[1]?.includes("-") ? 2 : 1);
  return { head: [...date, ...(title?.token === token ? tickets : [])], subject: words };
};

const inProject = (to: ProjectTitle): string => {
  const { head, subject } = partsOf(to);
  return `[${to.token}] ${[...head, ...subject].join(" ")}`;
};

const asLead = ({ slug, role = "IC", ...to }: LeadTitle): string => {
  const { head, subject } = partsOf(to);
  return `[${to.token}] ${[...head, role, slug, ...subject].join(" ")}`;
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

// A title from before seats opens with its project, role and work, which a row shows from the seat, so only the rest is shown.
const shown = (name: string): string => {
  const title = parse(name);
  if (!title) return name;
  if (!title.role) return title.rest;
  const after = title.words.slice(title.words.indexOf(title.role) + 1);
  return (isSlugged(title.role) ? after.slice(1) : after).join(" ") || title.rest;
};

// A row draws an old title's project token apart from the rest of its words.
const split = (name: string): { token?: string; rest: string } => {
  const title = parse(name);
  return title ? { token: title.token, rest: title.rest } : { rest: name };
};

export const Titles = { asLead, belongsTo, inProject, isSlugged, parse, shown, split, subjectOf, tagOf, wordAfterRole };
