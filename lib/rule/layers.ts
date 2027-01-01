import { join } from "node:path";
import { readTextSafe } from "../file.ts";
import { Sidecar } from "../sidecar/paths.ts";
import { Projects } from "../project/store.ts";
import { ProjectPurpose } from "../project/purpose.ts";
import { FolderTrust } from "../project/trust.ts";
import { RuleStore, type RuleAddress } from "./store.ts";
import { Stamp } from "../artifact/stamp.ts";
import type { Seat } from "../../shared/types/conversation/status.ts";
import type { ArtifactTask, Project, Role } from "../../shared/types/workstream/state.ts";
import { andList } from "../../shared/utils/text.ts";
import { Workstreams } from "../../shared/utils/workstream/name.ts";

export const LayerLevel = ["project", "domain", "team", "agent", "profile", "above"] as const;
export type LayerLevel = (typeof LayerLevel)[number];

export interface Layer {
  level: LayerLevel;
  of: string;
  edit?: string;
  text: string;
  at?: number;
}

interface Place {
  domain?: string;
  team?: string;
}

const DOMAIN_SEATS: readonly Role[] = ["DL", "AL", "IC"];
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

// Claude Code starts nobody in a folder the user has not accepted, and the Project Lead is the one who can ask for it.
const untrustedIn = async ({ folders }: Project): Promise<string> => {
  const shut = await FolderTrust.shutOf(folders);
  return shut.length
    ? `\nClaude Code does not trust ${andList(shut)} yet, so no agent reaches ${shut.length === 1 ? "it" : "them"}. Tell the user to press Trust for ${shut.length === 1 ? "it" : "each"} in Waits for you, over your chat.`
    : "";
};

const cardOf = async (project: Project): Promise<Layer> => {
  const purpose = ProjectPurpose.of(project)?.text;
  const text = `${project.name} [${project.token}], ${project.folders.join(", ")}${purpose ? `: ${purpose}` : ""}${await untrustedIn(project)}`;
  return { level: "project", of: project.name, text };
};

const onPath = async (seat: Seat): Promise<Layer[]> => {
  const { role } = seat;
  const project = Projects.find(seat.project);
  if (!project) return [];
  if (role === "PL") return [await cardOf(project)];
  const { domain, team } = placeOf(seat, project);
  const address = { project: project.key };
  return [
    ...ruleOf({ level: "project", address, of: project.name }),
    ...(domain && DOMAIN_SEATS.includes(role)
      ? ruleOf({ level: "domain", address: { ...address, domain }, of: domain })
      : []),
    ...(team && TEAM_SEATS.includes(role) ? ruleOf({ level: "team", address: { ...address, team }, of: team }) : []),
  ];
};

const TAGS: Record<LayerLevel, string> = {
  project: "project-rule",
  domain: "domain-rule",
  team: "team-rule",
  agent: "agent",
  profile: "profile",
  above: "folder-rules",
};

const blockOf = ({ level, of, edit, text, at }: Layer): string =>
  `<${TAGS[level]} of="${of}"${edit ? ` edit="${edit}"` : ""}${at ? ` at="${at}"` : ""}>\n${text}\n</${TAGS[level]}>`;

export const Layers = { blockOf, onPath };
