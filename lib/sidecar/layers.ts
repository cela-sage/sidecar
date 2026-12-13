import { join } from "node:path";
import { readTextSafe } from "../files.ts";
import { Sidecar } from "./paths.ts";
import { Projects } from "./projects.ts";
import { ProjectPurpose } from "./purpose.ts";
import { RuleStore, type RuleAddress } from "./rules.ts";
import { Stamp } from "./stamp.ts";
import type { Seat } from "../../shared/types/session.ts";
import type { ArtifactTask, Project, Role } from "../../shared/types/task.ts";
import { ProjectFolders } from "../../shared/utils/project-folders.ts";
import { Workstreams } from "../../shared/utils/workstream.ts";

export const RuleLevel = ["project", "domain", "team"] as const;
export type RuleLevel = (typeof RuleLevel)[number];

export const LayerLevel = [...RuleLevel, "agent", "profile"] as const;
export type LayerLevel = (typeof LayerLevel)[number];

export interface Layer {
  level: LayerLevel;
  of: string;
  edit?: string;
  text: string;
  at?: number;
}

export interface LayerAsk {
  seat?: Seat;
  cwd?: string;
}

export interface HookAsk {
  layer?: Layer;
  transcript: string;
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

const placeOf = ({ domain, team }: Seat, { key }: Project): Place => {
  const crew = team ? stampOf(team) : undefined;
  if (team && crew?.project === key && Workstreams.isTeam(crew)) return { domain: crew.domain, team };
  const home = domain ? stampOf(`${key}-${domain}`) : undefined;
  return home?.project === key && Workstreams.isDomain(home) ? { domain: home.domain } : {};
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

// A conversation the sidecar seated loads the rules of its project, domain and team. Any other loads its folder's project rule.
const onPath = ({ seat, cwd = "" }: LayerAsk): Layer[] => {
  const projects = Projects.list();
  if (seat?.role === "EA") return cardsOf(projects);
  const project = seat?.project
    ? projects.find((one) => one.key === seat.project)
    : ProjectFolders.holding(projects, cwd);
  if (!project) return [];
  const role = seat?.role;
  const { domain, team } = seat && role ? placeOf(seat, project) : {};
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

const TAGS: Record<LayerLevel, string> = {
  project: "project-rule",
  domain: "domain-rule",
  team: "team-rule",
  agent: "agent",
  profile: "profile",
};

const blockOf = ({ level, of, edit, text, at }: Layer): string =>
  `<${TAGS[level]} of="${of}"${edit ? ` edit="${edit}"` : ""}${at ? ` at="${at}"` : ""}>\n${text}\n</${TAGS[level]}>`;

// The record time of each copy the transcript holds, 0 for a rule, which carries none.
const heldAts = ({ transcript, level }: Pick<HookAsk, "transcript"> & Pick<Layer, "level">): number[] => {
  const at = new RegExp(`<${TAGS[level]} [^>]*?at=\\\\?"(\\d+)`);
  return (readTextSafe(transcript) ?? "")
    .split("\n")
    .filter((line) => line.includes('"SessionStart') && line.includes(`<${TAGS[level]} `))
    .map((line) => Number(at.exec(line)?.[1] ?? 0));
};

// A resume replays the copy its transcript holds, as the sidecar's own rule does, and gets the layer again only when it was written since.
const hookText = ({ layer, transcript, source }: HookAsk): string | undefined => {
  if (!layer) return undefined;
  const held = source === "resume" ? heldAts({ transcript, level: layer.level }) : [];
  return !held.length || (layer.at ?? 0) > Math.max(...held) ? blockOf(layer) : undefined;
};

export const Layers = { hookText, onPath };
