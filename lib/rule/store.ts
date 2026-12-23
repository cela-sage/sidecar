import { existsSync, mkdirSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { mtimeOf, readTextSafe, writeAtomic } from "../file.ts";
import { Sidecar } from "../sidecar/paths.ts";
import { Refusal } from "../refusal.ts";
import { RuleSize } from "../../shared/utils/project/index.ts";

export interface RuleAddress {
  project: string;
  domain?: string;
  team?: string;
}

export interface Rule {
  text: string;
  updatedAt?: string;
}

export interface RuleWrite {
  address: RuleAddress;
  text: string;
}

export interface ScopeAsk {
  name: string;
  text: string;
}

export interface ScopeParts extends ScopeAsk {
  owns: string;
  leaves: string;
}

const { MAX_CHARS } = RuleSize;
const COMMENTS = /<!--[\s\S]*?-->/g;
const OWNS = "Owns";
const LEAVES = "Leaves to others";
const LABEL = /^\*\*([^*:]+)(?::\*\*|\*\*:)(.*)$/;
const HEADING = /^#{1,6}\s+([^:]+):?\s*$/;
const BULLET = /^\s*[-*]\s+/;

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
  const updatedAt = updatedAtOf(path);
  return { text: readTextSafe(path) ?? "", ...(updatedAt ? { updatedAt } : {}) };
};

const write = ({ address, text }: RuleWrite): void => {
  if (text.length > MAX_CHARS)
    throw new Refusal(
      `this rule runs ${text.length} characters and a rule holds ${MAX_CHARS}, because past 10,000 Claude Code gives the model a path and the first 2,000`,
      2,
    );
  writeAtomic({ path: pathOf(address), text });
};

const create = (address: RuleAddress, purpose?: string): void => {
  const path = pathOf(address);
  if (!statSync(path, { throwIfNoEntry: false })) writeAtomic({ path, text: purpose ? `<!-- ${purpose} -->\n` : "" });
};

const bodyOf = ({ text }: Pick<Rule, "text">): string => text.replace(COMMENTS, "").trim();

const isBlank = (address: RuleAddress): boolean => !bodyOf(read(address));

const loaded = (address: RuleAddress): string | undefined => bodyOf(read(address)) || undefined;

// Claude writes a part on its label's line, as a list under it, or as both, so a part runs to the next label or heading.
const partOf = (text: string, label: string): string => {
  const lines: string[] = [];
  let isIn = false;
  for (const line of text.split("\n")) {
    const [, name, rest = ""] = LABEL.exec(line) ?? HEADING.exec(line) ?? [];
    if (name) isIn = name.trim().toLowerCase() === label.toLowerCase();
    if (isIn) lines.push(name ? rest : line);
  }
  return lines.join("\n").trim();
};

const inOneLine = (part: string): string => {
  const [first = "", ...rest] = part.split("\n");
  if (!BULLET.test(first)) return first;
  return [first, ...rest].flatMap((line) => (BULLET.test(line) ? [line.replace(BULLET, "")] : [])).join("; ");
};

const ownsOf = (address: RuleAddress): string | undefined =>
  inOneLine(partOf(loaded(address) ?? "", OWNS)).trim() || undefined;

// The heading is the level's own name, so a scope written before a rename or a merge still lands.
const demandScope = ({ name, text }: ScopeAsk): string => {
  const [first = "", ...rest] = text.trim().split("\n");
  const body = (/^#\s/.test(first) ? rest.join("\n") : text).trim();
  const scope = `# ${name.trim()}\n\n${body}`;
  const misses = [
    ...(partOf(body, OWNS) ? [] : [`an "**${OWNS}:**" line on what lands in it`]),
    ...(partOf(body, LEAVES) ? [] : [`a "**${LEAVES}:**" line on what it does not do and where that goes`]),
  ];
  if (misses.length) throw new Refusal(`the scope of ${name} needs ${misses.join(" and ")}`, 2);
  if (scope.length > MAX_CHARS)
    throw new Refusal(`the scope of ${name} runs ${scope.length} characters and a rule holds ${MAX_CHARS}`, 2);
  return scope;
};

/** The scope with each part it lacks filled in, for a rule the user wrote in a shape of their own. */
const filledScope = ({ name, text, owns, leaves }: ScopeParts): string => {
  const parts = [
    ...(partOf(text, OWNS) ? [] : [`**${OWNS}:** ${owns}`]),
    ...(partOf(text, LEAVES) ? [] : [`**${LEAVES}:** ${leaves}`]),
  ];
  return demandScope({ name, text: [text.trim(), ...parts].filter(Boolean).join("\n\n") });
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

const folderOf = (project: string): string => dirname(pathOf({ project }));

export const RuleStore = {
  MAX_CHARS,
  carry,
  create,
  demandScope,
  filledScope,
  folderOf,
  isBlank,
  isWord,
  loaded,
  ownsOf,
  read,
  write,
};
