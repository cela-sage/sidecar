import type { ProjectProposal, ProposedDomain, ProposedTeam } from "../../../../shared/types/project.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { RuleDraft } from "../../rule/draft.ts";
import type { DomainLine, ProjectLine, TeamLine } from "./propose.ts";

const isSameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

const scopeOf = (scope: string): string | undefined => {
  const { text } = RuleDraft.fitted(RuleDraft.parsed(scope));
  return text.trim() ? text : undefined;
};

const landProject = (job: ProjectProposal, { summary, scope }: ProjectLine): void => {
  if (summary) job.summary = summary;
  const drafted = RuleDraft.fitted(RuleDraft.parsed(scope));
  job.rule = drafted.text.trim() ? { state: "drafted", ...drafted } : { state: "none" };
};

const landDomain = (job: ProjectProposal, { domain: name, emoji, note, folders, scope }: DomainLine): void => {
  const known = job.domains.find((one) => isSameName(one.name, name));
  const isOpen = !job.domains.some((one) => one.word);
  if (!known && !isOpen) return;
  const written = { folders, ...(emoji ? { emoji } : {}), ...(scopeOf(scope) ? { scope: scopeOf(scope) } : {}) };
  if (known) Object.assign(known, written, known.note ? {} : { note });
  else job.domains.push({ name, note, ...written });
};

// A team's channel is its name, so the project holds each name once, whichever domain it is under.
const newTeam = (job: ProjectProposal, { team: title, home, note, scope }: TeamLine): void => {
  const domain = home ? job.domains.find((one) => isSameName(one.name, home)) : undefined;
  if (!domain || job.teams.some((one) => Workstreams.slugOf(one.title) === Workstreams.slugOf(title))) return;
  const written = scopeOf(scope);
  job.teams.push({
    slug: title,
    title,
    isStray: false,
    home: domain.name,
    note,
    isNew: true,
    ...(written ? { scope: written } : {}),
  });
};

const landTeam = (job: ProjectProposal, line: TeamLine): void => {
  const { team: slug, home, scope } = line;
  const team = job.teams.find((one) => one.slug === slug);
  if (!team && !job.project) return newTeam(job, line);
  if (!team) return;
  const domain = home ? job.domains.find((one) => isSameName(one.name, home)) : undefined;
  if (team.isStray && domain) team.home = domain.name;
  const written = scopeOf(scope);
  if (written) team.scope = written;
};

const keptDomain = ({ scope: _scope, emoji: _emoji, ...kept }: ProposedDomain): ProposedDomain => kept;

const keptTeam = ({ scope: _scope, home, ...kept }: ProposedTeam): ProposedTeam => ({
  ...kept,
  ...(home && !kept.isStray ? { home } : {}),
});

export const ProposalLines = { domain: landDomain, keptDomain, keptTeam, project: landProject, team: landTeam };
