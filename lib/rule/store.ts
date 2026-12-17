import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { mtimeOf, readTextSafe, writeAtomic } from "../file.ts";
import { Sidecar } from "../sidecar/paths.ts";
import { Refusal } from "../refusal.ts";

export interface RuleAddress {
  project: string;
  domain?: string;
  team?: string;
}

export interface Rule {
  text: string;
  isDraft: boolean;
  updatedAt?: string;
}

export interface RuleWrite {
  address: RuleAddress;
  text: string;
  isDraft?: boolean;
}

export interface ScopeAsk {
  name: string;
  text: string;
}

const MAX_CHARS = 9500;
const DRAFT_MARK = "<!-- draft -->\n";
const COMMENTS = /<!--[\s\S]*?-->/g;
const OWNS = /^\*\*Owns:\*\*[ \t]*(\S.*)$/m;
const LEAVES = /^\*\*Leaves to others:\*\*[ \t]*(\S.*)$/m;

const isWord = (word: string): boolean => /^[a-z0-9][a-z0-9_-]*$/i.test(word);

const levelOf = ({ domain, team }: RuleAddress): string[] => {
  if (domain) return ["domains", domain];
  return team ? ["teams", team] : [];
};

const pathOf = (address: RuleAddress): string =>
  join(Sidecar.home(), "projects", address.project, ...levelOf(address), "rule.md");

const updatedAtOf = (path: string): string | undefined => {
  const mtime = mtimeOf(path);
  return mtime ? new Date(mtime).toISOString() : undefined;
};

const read = (address: RuleAddress): Rule => {
  const path = pathOf(address);
  const raw = readTextSafe(path) ?? "";
  const isDraft = raw.startsWith(DRAFT_MARK);
  const updatedAt = updatedAtOf(path);
  return { text: isDraft ? raw.slice(DRAFT_MARK.length) : raw, isDraft, ...(updatedAt ? { updatedAt } : {}) };
};

const write = ({ address, text, isDraft = false }: RuleWrite): void => {
  if (text.length > MAX_CHARS)
    throw new Refusal(
      `this rule runs ${text.length} characters and a rule holds ${MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
      2,
    );
  writeAtomic({ path: pathOf(address), text: `${isDraft ? DRAFT_MARK : ""}${text}` });
};

const create = (address: RuleAddress, purpose?: string): void => {
  const path = pathOf(address);
  if (!statSync(path, { throwIfNoEntry: false })) writeAtomic({ path, text: purpose ? `<!-- ${purpose} -->\n` : "" });
};

const bodyOf = ({ text }: Pick<Rule, "text">): string => text.replace(COMMENTS, "").trim();

const isBlank = (address: RuleAddress): boolean => !bodyOf(read(address));

const loaded = (address: RuleAddress): string | undefined => {
  const rule = read(address);
  return rule.isDraft ? undefined : bodyOf(rule) || undefined;
};

const ownsOf = (address: RuleAddress): string | undefined => loaded(address)?.match(OWNS)?.[1]?.trim();

// The heading is the level's own name, so a draft written before a rename or a merge still lands.
const demandScope = ({ name, text }: ScopeAsk): string => {
  const [first = "", ...rest] = text.trim().split("\n");
  const body = (/^#\s/.test(first) ? rest.join("\n") : text).trim();
  const scope = `# ${name.trim()}\n\n${body}`;
  const misses = [
    ...(OWNS.test(body) ? [] : ['an "**Owns:**" line on what lands in it']),
    ...(LEAVES.test(body) ? [] : ['a "**Leaves to others:**" line on what it does not do and where that goes']),
  ];
  if (misses.length) throw new Refusal(`the scope of ${name} needs ${misses.join(" and ")}`, 2);
  if (scope.length > MAX_CHARS)
    throw new Refusal(`the scope of ${name} runs ${scope.length} characters and a rule holds ${MAX_CHARS}`, 2);
  return scope;
};

export interface RuleMove {
  from: RuleAddress;
  to: RuleAddress;
}

const carry = ({ from, to }: RuleMove): void => {
  const was = dirname(pathOf(from));
  if (!existsSync(was)) return;
  const now = dirname(pathOf(to));
  mkdirSync(dirname(now), { recursive: true });
  renameSync(was, now);
};

export const RuleStore = { MAX_CHARS, carry, create, demandScope, isBlank, isWord, loaded, ownsOf, read, write };
