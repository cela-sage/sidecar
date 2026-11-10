import { mkdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readTextSafe } from "../files.ts";
import { Sidecar } from "./paths.ts";
import { Refusal } from "./refusal.ts";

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

const MAX_CHARS = 9500;
const DRAFT_MARK = "<!-- draft -->\n";
const COMMENTS = /<!--[\s\S]*?-->/g;

const isWord = (word: string): boolean => /^[a-z0-9][a-z0-9_-]*$/i.test(word);

const pathOf = ({ project, domain, team }: RuleAddress): string => {
  const level = domain ? ["domains", domain] : team ? ["teams", team] : [];
  return join(Sidecar.home(), "projects", project, ...level, "rule.md");
};

const updatedAtOf = (path: string): string | undefined => {
  const stats = statSync(path, { throwIfNoEntry: false });
  return stats && stats.mtime.toISOString();
};

const read = (address: RuleAddress): Rule => {
  const path = pathOf(address);
  const raw = readTextSafe(path) ?? "";
  const isDraft = raw.startsWith(DRAFT_MARK);
  const updatedAt = updatedAtOf(path);
  return { text: isDraft ? raw.slice(DRAFT_MARK.length) : raw, isDraft, ...(updatedAt ? { updatedAt } : {}) };
};

const place = (path: string, text: string): void => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.next`, text);
  renameSync(`${path}.next`, path);
};

const write = ({ address, text, isDraft = false }: RuleWrite): void => {
  if (text.length > MAX_CHARS)
    throw new Refusal(
      `this rule runs ${text.length} characters and a rule holds ${MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
      2,
    );
  place(pathOf(address), `${isDraft ? DRAFT_MARK : ""}${text}`);
};

const create = (address: RuleAddress, purpose?: string): void => {
  const path = pathOf(address);
  if (!statSync(path, { throwIfNoEntry: false })) place(path, purpose ? `<!-- ${purpose} -->\n` : "");
};

const bodyOf = ({ text }: Pick<Rule, "text">): string => text.replace(COMMENTS, "").trim();

const isBlank = (address: RuleAddress): boolean => !bodyOf(read(address));

const loaded = (address: RuleAddress): string | undefined => {
  const rule = read(address);
  return rule.isDraft ? undefined : bodyOf(rule) || undefined;
};

export const RuleStore = { MAX_CHARS, create, isBlank, isWord, loaded, read, write };
