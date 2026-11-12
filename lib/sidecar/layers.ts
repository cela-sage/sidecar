import { join } from "node:path";
import { readTextSafe } from "../files.ts";
import { ConversationTitle } from "./conversation-title.ts";
import { Sidecar } from "./paths.ts";
import { Projects } from "./projects.ts";
import { ProjectPurpose } from "./purpose.ts";
import { RuleStore, type RuleAddress } from "./rules.ts";
import { Stamp } from "./stamp.ts";
import type { ArtifactTask, Project, Role } from "../../shared/types/task.ts";
import { ProjectFolders } from "../../shared/utils/project-folders.ts";
import { Titles, type RoleTitle } from "../../shared/utils/titles.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";

export const LayerLevel = ["project", "domain", "team"] as const;
export type LayerLevel = (typeof LayerLevel)[number];

export interface Layer {
  level: LayerLevel;
  of: string;
  edit?: string;
  text: string;
}

export interface LayerAsk {
  title?: string;
  cwd?: string;
}

export interface HookAsk {
  level: LayerLevel;
  transcript: string;
  cwd: string;
  source: string;
}

interface Place {
  domain?: string;
  team?: string;
}

const DOMAIN_SEATS: readonly Role[] = ["DL", "SL", "AL", "IC"];
const TEAM_SEATS: readonly Role[] = ["AL", "IC"];

const stampOf = (slug: string): ArtifactTask | undefined => {
  if (!RuleStore.isWord(slug)) return undefined;
  const text = readTextSafe(join(Sidecar.artifacts(), `${slug}.md`));
  return text ? Stamp.task(Stamp.fields(text)) : undefined;
};

const placeOf = (title: RoleTitle, { key }: Project): Place => {
  const word = Titles.wordAfterRole(title);
  if (!word) return {};
  const team = stampOf(word);
  if (team?.project === key && Workstreams.isTeam(team)) return { domain: team.domain, team: word };
  const domain = stampOf(`${key}-${word}`);
  return domain?.project === key && Workstreams.isDomain(domain) ? { domain: domain.domain } : {};
};

const scopeOf = ({ domain, team }: RuleAddress): string => {
  if (domain) return ` --domain ${domain}`;
  return team ? ` --team ${team}` : "";
};

export interface LayerRuleOptions {
  level: LayerLevel;
  address: RuleAddress;
  of: string;
}

const ruleOf = ({ level, address, of }: LayerRuleOptions): Layer[] => {
  const text = RuleStore.loaded(address);
  const scope = scopeOf(address);
  return text ? [{ level, of, edit: `sidecar rule ${address.project}${scope}`, text }] : [];
};

const cardOf = (project: Project): string => {
  const purpose = ProjectPurpose.of(project)?.text;
  return `- ${project.name} [${project.token}], ${project.folders.join(", ")}${purpose ? `: ${purpose}` : ""}`;
};

const cardsOf = (projects: Project[]): Layer[] =>
  projects.length ? [{ level: "project", of: "every project", text: projects.map(cardOf).join("\n") }] : [];

const onPath = ({ title, cwd = "" }: LayerAsk): Layer[] => {
  const parsed = title ? Titles.parse(title) : undefined;
  const projects = Projects.list();
  if (parsed?.role === "EA") return cardsOf(projects);
  const project = parsed
    ? projects.find((one) => one.token.toLowerCase() === parsed.token.toLowerCase())
    : ProjectFolders.holding(projects, cwd);
  if (!project) return [];
  const { role } = parsed ?? {};
  const { domain, team } = parsed && role ? placeOf(parsed, project) : {};
  const address = { project: project.key };
  return [
    ...ruleOf({ level: "project", address, of: project.name }),
    ...(domain && role && DOMAIN_SEATS.includes(role)
      ? ruleOf({ level: "domain", address: { ...address, domain }, of: domain })
      : []),
    ...(team && role && TEAM_SEATS.includes(role)
      ? ruleOf({ level: "team", address: { ...address, team }, of: team })
      : []),
  ];
};

const tagOf = (level: LayerLevel): string => `${level}-rule`;

const blockOf = ({ level, of, edit, text }: Layer): string =>
  `<${tagOf(level)} of="${of}"${edit ? ` edit="${edit}"` : ""}>\n${text}\n</${tagOf(level)}>`;

// A resume replays the copy its transcript holds, as the sidecar's own rule does.
const isHeld = ({ transcript, level }: Pick<HookAsk, "transcript" | "level">): boolean =>
  (readTextSafe(transcript) ?? "")
    .split("\n")
    .some((line) => line.includes('"SessionStart') && line.includes(`<${tagOf(level)} `));

const hookText = ({ level, transcript, cwd, source }: HookAsk): string | undefined => {
  if (source === "resume" && isHeld({ transcript, level })) return undefined;
  const title = ConversationTitle.ofHook(transcript);
  const layer = onPath({ title, cwd }).find((one) => one.level === level);
  return layer && blockOf(layer);
};

export const Layers = { hookText, onPath };
