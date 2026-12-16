import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { RuleStore, type RuleAddress } from "../../../../lib/rule/store.ts";
import type { HistoryEntry } from "../../../../shared/types/workstream/history.ts";
import type {
  OnboardDocument,
  OnboardEdits,
  OnboardReport,
  ProjectProposal,
} from "../../../../shared/types/project.ts";
import type { Project } from "../../../../shared/types/workstream/state.ts";
import * as Events from "../../../db/events.ts";
import { Domains } from "../domain.ts";
import { TaskCaller, type Caller } from "../../workstream/caller.ts";
import { TaskHistory } from "../../workstream/history.ts";
import { TaskLane } from "../../workstream/lane.ts";
import { ProjectProposals } from "./index.ts";

export interface ApplyAsk {
  id: string;
  project: Project;
  caller: Caller;
  told?: string;
  edits?: OnboardEdits;
}

const Edits = z.object({
  emojis: z.record(z.string(), z.string()).optional(),
  homes: z.record(z.string(), z.string()).optional(),
});

const OWNER: Caller = { who: "YOU" };

const authorised = (session: string, told?: string): Caller => {
  const caller = TaskCaller.of(session);
  const user = SidecarConfig.user();
  if (caller.who === "YOU") {
    if (told) throw new Refusal(`you are ${user}, so onboard without --told`, 2);
    return caller;
  }
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("onboarding a project");
  if (!told?.trim())
    throw new Refusal(`onboarding a project is ${user}'s, so an agent runs it only with --told "<their words>"`, 2);
  return caller;
};

const isSaved = (address: RuleAddress): boolean => !RuleStore.read(address).isDraft && !RuleStore.isBlank(address);

export interface OnboardPlacedOptions {
  report: OnboardReport;
  address: RuleAddress;
  document: OnboardDocument;
  text?: string;
}

const placed = ({ report, address, document, text }: OnboardPlacedOptions): void => {
  if (!text) return;
  if (isSaved(address)) return void report.kept.push(document);
  RuleStore.write({ address, text, isDraft: true });
  report.written.push(document);
};

export interface OnboardApplyDomainsOptions {
  report: OnboardReport;
  job: ProjectProposal;
  key: string;
  edits: OnboardEdits;
}

const applyDomains = ({ report, job, key, edits }: OnboardApplyDomainsOptions): void => {
  for (const domain of job.domains) {
    const opened = domain.word ? undefined : Domains.open({ name: domain.name, project: key, note: domain.note });
    if (opened) report.domainsOpened.push({ slug: opened.slug, title: opened.title });
    const word = domain.word ?? opened?.task.domain;
    if (!word) continue;
    const slug = opened?.slug ?? `${key}-${word}`;
    const chosen = edits.emojis?.[domain.name];
    const emoji = chosen ?? (Domains.bySlug(slug).task.emoji ? undefined : domain.emoji);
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
  edits: OnboardEdits;
}

const applyTeams = ({ report, job, key, edits }: OnboardApplyTeamsOptions): void => {
  for (const team of job.teams) {
    const home = edits.homes?.[team.slug] ?? team.home;
    if (team.isStray && home) {
      TaskLane.setDomain({ given: team.slug, caller: OWNER, name: home });
      report.teamsMoved.push({ slug: team.slug, domain: home });
    }
    if (team.isStray && !home) report.teamsWithoutHome.push(team.slug);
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
    ...(caller.from ? { from: caller.from } : {}),
    kind: "onboard",
    project: key,
    ...(told ? { told } : {}),
  };
  for (const slug of [...Domains.all(key).map((one) => one.slug), ...job.teams.map((one) => one.slug)])
    TaskHistory.append(slug, entry);
};

const apply = ({ id, project, caller, told, edits = {} }: ApplyAsk): OnboardReport => {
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
  applyDomains({ report, job, key: project.key, edits });
  applyTeams({ report, job, key: project.key, edits });
  const rule = job.rule.state === "drafted" ? job.rule.text : undefined;
  placed({ report, address: { project: project.key }, document: { level: "project", name: project.name }, text: rule });
  noted({ job, key: project.key, caller, told });
  Events.publish({ topic: "rule.changed", key: "", data: { project: project.key } });
  Events.publish({ topic: "projects.changed", key: "", data: {} });
  return report;
};

export const ProjectOnboard = { Edits, apply, authorised };
