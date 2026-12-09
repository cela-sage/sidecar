import { Role } from "../types/task.ts";

interface RoleTitle {
  token: string;
  rest: string;
  role?: Role;
  words: string[];
}

const SLUGGED: readonly Role[] = ["SL", "AL", "IC"];

const isRole = (word = ""): word is Role => Role.some((one) => one === word);

const parse = (name: string): RoleTitle | undefined => {
  const hit = /^\[([^\]]+)\]\s+(.+)$/.exec(name.trim());
  if (!hit?.[1] || !hit[2]) return undefined;
  const words = hit[2].split(/\s+/);
  return { token: hit[1], rest: hit[2], role: words.find(isRole), words };
};

const tagOf = (role?: Role): Role | undefined => (role === "EA" ? undefined : role);

// A title from before seats opens with its project, role and work, which a row shows from the seat, so only the rest is shown.
const shown = (name: string): string => {
  const title = parse(name);
  if (!title) return name;
  if (!title.role) return title.rest;
  const after = title.words.slice(title.words.indexOf(title.role) + 1);
  return (SLUGGED.includes(title.role) ? after.slice(1) : after).join(" ") || title.rest;
};

// A row draws an old title's project token apart from the rest of its words.
const split = (name: string): { token?: string; rest: string } => {
  const title = parse(name);
  return title ? { token: title.token, rest: title.rest } : { rest: name };
};

export const Titles = { shown, split, tagOf };
