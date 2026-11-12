import { basename, join } from "node:path";
import { readTextSafe } from "../../../lib/files.ts";
import { Layers, type LayerLevel } from "../../../lib/sidecar/layers.ts";
import { configRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import { RuleStore, type RuleAddress } from "../../../lib/sidecar/rules.ts";
import type { RuleStack, RuleStackRow } from "../../../shared/types/project-proposal.ts";
import type { Project, Role } from "../../../shared/types/task.ts";
import { Roles } from "../sessions/roles.ts";
import { Domains } from "../tasks/domains.ts";
import { TaskFiles } from "../tasks/file.ts";
import { RuleDraft } from "./draft.ts";

type Seat = Extract<Role, "DL" | "IC">;

interface Place {
  domain?: { word: string; title: string };
  team?: { slug: string; title: string };
}

const SEAT_NAMES: Record<Seat, string> = { DL: "Domain Lead", IC: "Individual Contributor" };
const LEVEL_NAMES: Record<LayerLevel, string> = { project: "Project rule", domain: "Domain rule", team: "Team rule" };
const NOT_A_WORD = "(rules)";

const lockedRow = (row: Pick<RuleStackRow, "id" | "name" | "who" | "text" | "path">): RuleStackRow => ({
  ...row,
  isLocked: true,
  isDraft: false,
  isLoaded: true,
});

const placeOf = ({ project, domain, team }: RuleAddress): Place => {
  if (team) {
    const file = TaskFiles.open(team);
    const home = file.task.domain ? Domains.named(project, file.task.domain) : undefined;
    return {
      team: { slug: file.slug, title: file.title },
      ...(home?.task.domain ? { domain: { word: home.task.domain, title: home.title } } : {}),
    };
  }
  if (!domain) return {};
  const file = Domains.named(project, domain);
  return file?.task.domain ? { domain: { word: file.task.domain, title: file.title } } : {};
};

const yourRules = (): RuleStackRow[] => {
  const path = join(configRoot(), "CLAUDE.md");
  const text = readTextSafe(path);
  return text
    ? [lockedRow({ id: "you", name: "Your rules", who: "You wrote them, for every project", text, path })]
    : [];
};

const seatRow = (seat: Seat): RuleStackRow[] => {
  const path = Roles.fileOf(seat);
  const text = path ? readTextSafe(path) : undefined;
  return path && text ? [lockedRow({ id: "seat", name: "Seat file", who: SEAT_NAMES[seat], text, path })] : [];
};

const repoRows = ({ folders }: Project): RuleStackRow[] =>
  folders.flatMap((folder) => {
    const path = join(folder, "CLAUDE.md");
    const text = readTextSafe(path);
    if (!text) return [];
    return [lockedRow({ id: `repo:${folder}`, name: "The repo's own CLAUDE.md", who: basename(folder), text, path })];
  });

export interface StackTitleOptions {
  project: Project;
  seat: Seat;
  word?: string;
}

const titleOf = ({ project: { token }, seat, word }: StackTitleOptions): string =>
  `[${token}] ${seat}${word ? ` ${word}` : ""} ${NOT_A_WORD}`;

export interface StackRuleRowOptions {
  level: LayerLevel;
  address: RuleAddress;
  who: string;
  loaded: LayerLevel[];
}

const ruleRow = ({ level, address, who, loaded }: StackRuleRowOptions): RuleStackRow => {
  const { text, isDraft } = RuleStore.read(address);
  const { domain, team } = address;
  return {
    id: level,
    name: LEVEL_NAMES[level],
    who,
    text,
    isLocked: false,
    isDraft,
    isLoaded: loaded.includes(level),
    ...(domain ? { domain } : {}),
    ...(team ? { team } : {}),
  };
};

const of = (project: Project, address: RuleAddress): RuleStack => {
  const { domain, team } = placeOf(address);
  const seat: Seat = team ? "IC" : "DL";
  const loaded = Layers.onPath({ title: titleOf({ project, seat, word: team?.slug ?? domain?.word }) }).map(
    (one) => one.level,
  );
  const base = { project: project.key };
  return {
    seat: team ? `an Individual Contributor on ${team.title}` : `the Domain Lead of ${domain?.title ?? project.name}`,
    isDrafting: RuleDraft.isDrafting(project.key),
    rows: [
      ...yourRules(),
      ruleRow({ level: "project", address: base, who: project.name, loaded }),
      ...(domain
        ? [ruleRow({ level: "domain", address: { ...base, domain: domain.word }, who: domain.title, loaded })]
        : []),
      ...(team ? [ruleRow({ level: "team", address: { ...base, team: team.slug }, who: team.title, loaded })] : []),
      ...seatRow(seat),
      ...(team ? repoRows(project) : []),
    ],
  };
};

const fixedChars = (): number => {
  let total = 0;
  for (const path of [join(configRoot(), "CLAUDE.md"), Roles.fileOf("DL"), join(Sidecar.root(), "rules", "sidecar.md")])
    total += path ? (readTextSafe(path)?.length ?? 0) : 0;
  return total;
};

export const RuleStacks = { fixedChars, of };
