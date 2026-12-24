import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore, type Rule, type RuleAddress } from "../../../lib/rule/store.ts";
import type { RulePage } from "../../../shared/types/project.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import * as Events from "../../db/events.ts";
import { Projects } from "../project/index.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { RuleBeside } from "./beside.ts";
import { RuleDraft } from "./draft.ts";

export interface RuleRead extends Rule {
  isDrafting: boolean;
}

export interface RuleCliAsk extends RuleAddress {
  written?: { text: string };
  isFromFolders?: boolean;
}

const resolved = ({ project: given, domain, team }: RuleAddress): RuleAddress => {
  const project = Projects.named(given);
  if (!project)
    throw new Refusal(
      `no project '${given}'. One of: ${Projects.list()
        .map((one) => one.key)
        .join(", ")}`,
      2,
    );
  if (domain && team) throw new Refusal("a rule is of a domain or of a team, never both", 2);
  if (domain) {
    const word = Domains.named(project.key, domain)?.task.domain;
    if (!word) throw new Refusal(`no domain '${domain}' on ${project.key}`, 2);
    return { project: project.key, domain: word };
  }
  if (!team) return { project: project.key };
  const hit = TaskFiles.all().find(
    (one) => one.slug === team.toLowerCase() && one.task.project === project.key && Workstreams.isTeam(one.task),
  );
  if (!hit) throw new Refusal(`no team '${team}' on ${project.key}`, 2);
  return { project: project.key, team: hit.slug };
};

const read = (given: RuleAddress): RuleRead => {
  const address = resolved(given);
  const isDrafting = !address.domain && !address.team && RuleDraft.isDrafting(address.project);
  return { ...RuleStore.read(address), isDrafting };
};

const save = (given: RuleAddress, text: string): RuleRead => {
  const address = resolved(given);
  RuleStore.write({ address, text });
  Events.publish({ topic: "rule.changed", key: "", data: address });
  return read(address);
};

const projectOf = (given: string) => {
  const project = Projects.named(given);
  if (!project) throw new Refusal(`no project '${given}'`, 2);
  return project;
};

const page = (given: RuleAddress): RulePage => {
  const address = resolved(given);
  return { ...read(address), beside: RuleBeside.of(projectOf(address.project), address) };
};

const startDraft = (given: string, isReplacing: boolean): void => {
  void RuleDraft.start({ project: projectOf(given), isReplacing });
};

const cli = async ({ written, isFromFolders, ...given }: RuleCliAsk): Promise<RuleRead> => {
  if (isFromFolders) await RuleDraft.start({ project: projectOf(given.project) });
  return written ? save(given, written.text) : read(given);
};

export const ProjectRules = { cli, page, save, startDraft };
