import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { RuleStore, type RuleAddress } from "../../../../lib/rule/store.ts";
import type { HistoryEntry } from "../../../../shared/types/workstream/history.ts";
import type { OnboardDocument, OnboardReport, ProjectProposal } from "../../../../shared/types/project.ts";
import type { Project } from "../../../../shared/types/workstream/state.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import * as Events from "../../../db/events.ts";
import { Domains } from "../domain.ts";
import { UneditedRules } from "../../rule/unedited.ts";
import { TaskCaller, type Caller } from "../../workstream/caller.ts";
import { TaskHistory } from "../../workstream/history.ts";
import { TaskPlace } from "../../workstream/place.ts";
import { ProjectProposals } from "./index.ts";

export interface ApplyAsk {
  id: string;
  project: Project;
  caller: Caller;
  told?: string;
}

const OWNER: Caller = { who: "YOU" };

const authorised = (session: string, told?: string): Caller => {
  const caller = TaskCaller.of(session);
  const user = SidecarConfig.user();
  if (caller.who === "YOU") {
    if (told) throw new Refusal(`you are ${user}, so onboard without --told`, 2);
    return caller;
  }
  if (!told?.trim())
    throw new Refusal(`onboarding a project is ${user}'s, so an agent runs it only with --told "<their words>"`, 2);
  return caller;
};

export interface OnboardPlacedOptions {
  report: OnboardReport;
  address: RuleAddress;
  document: OnboardDocument;
  text?: string;
}

const placed = ({ report, address, document, text }: OnboardPlacedOptions): void => {
  if (!text) return;
  if (!RuleStore.isBlank(address)) return void report.kept.push(document);
  RuleStore.write({ address, text });
  UneditedRules.mark(address);
  report.written.push(document);
};

export interface OnboardApplyDomainsOptions {
  report: OnboardReport;
  job: ProjectProposal;
  key: string;
}

const applyDomains = ({ report, job, key }: OnboardApplyDomainsOptions): void => {
  for (const domain of job.domains) {
    const opened = domain.word ? undefined : Domains.open({ name: domain.name, project: key, note: domain.note });
    if (opened) report.domainsOpened.push({ slug: opened.slug, title: opened.title });
    const word = domain.word ?? opened?.task.domain;
    if (!word) continue;
    const slug = opened?.slug ?? `${key}-${word}`;
    const emoji = Domains.bySlug(slug).task.emoji ? undefined : domain.emoji;
    if (emoji) {
      Domains.setEmoji({ slug, emoji });
      report.emojis.push({ name: domain.name, emoji });
    }
    placed({
      report,
      address: { project: key, domain: word },
      document: { level: "domain", name: domain.name },
      text: domain.scope,
    });
  }
};

export interface OnboardApplyTeamsOptions {
  report: OnboardReport;
  job: ProjectProposal;
  key: string;
}

const applyTeams = ({ report, job, key }: OnboardApplyTeamsOptions): void => {
  for (const team of job.teams) {
    if (team.isStray && team.home) {
      TaskPlace.setDomain({ given: team.slug, caller: OWNER, name: team.home });
      report.teamsMoved.push({ slug: team.slug, domain: team.home });
    }
    if (team.isStray && !team.home) report.teamsWithoutHome.push(team.slug);
    placed({
      report,
      address: { project: key, team: team.slug },
      document: { level: "team", name: team.title },
      text: team.scope,
    });
  }
};

export interface OnboardNotedOptions {
  job: ProjectProposal;
  key: string;
  caller: Caller;
  told?: string;
}

const noted = ({ job, key, caller, told }: OnboardNotedOptions): void => {
  const entry: HistoryEntry = {
    at: new Date().toISOString(),
    who: caller.who,
    ...filled({ from: caller.from }),
    kind: "onboard",
    project: key,
    ...filled({ told }),
  };
  for (const slug of [...Domains.all(key).map((one) => one.slug), ...job.teams.map((one) => one.slug)])
    TaskHistory.append(slug, entry);
};

const apply = ({ id, project, caller, told }: ApplyAsk): OnboardReport => {
  const job = ProjectProposals.of(id);
  if (job.project !== project.key) throw new Refusal(`proposal ${id} is not of ${project.name}`, 2);
  if (job.phase !== "ready") throw new Refusal(`the proposal is ${job.phase}, so there is nothing to apply yet`, 2);
  const report: OnboardReport = {
    project: project.key,
    domainsOpened: [],
    teamsMoved: [],
    teamsWithoutHome: [],
    written: [],
    kept: [],
    emojis: [],
  };
  applyDomains({ report, job, key: project.key });
  applyTeams({ report, job, key: project.key });
  const rule = job.rule.state === "drafted" ? job.rule.text : undefined;
  placed({ report, address: { project: project.key }, document: { level: "project", name: project.name }, text: rule });
  noted({ job, key: project.key, caller, told });
  Events.publish({ topic: "rule.changed", key: "", data: { project: project.key } });
  Events.publish({ topic: "projects.changed", key: "", data: {} });
  return report;
};

export const ProjectOnboard = { apply, authorised };
