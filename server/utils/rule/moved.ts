import { partition, uniqBy } from "es-toolkit";
import { type RuleAddress, RuleStore } from "../../../lib/rule/store.ts";
import { errorText } from "../../../lib/text.ts";
import type { ChartNames } from "../../../shared/types/project.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { andList } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import * as Events from "../../db/events.ts";
import { Issues } from "../issue/raise.ts";
import { Domains } from "../project/domain.ts";
import { ScopeWriter } from "../project/proposal/scope.ts";
import { TaskFiles } from "../workstream/file.ts";
import { UneditedRules } from "./unedited.ts";

export interface TeamMove {
  team: TaskFile;
  domain: string;
}

export interface MovedRule {
  address: RuleAddress;
  title: string;
}

interface MovedRulePlan {
  again: MovedRule[];
  kept: MovedRule[];
}

interface Missed {
  error: unknown;
  rule: MovedRule;
}

interface Writing {
  rule: MovedRule;
  stopper: AbortController;
}

const writing = new Map<string, Writing>();

const homeOf = ({ task }: TaskFile): TaskFile | undefined =>
  task.project && task.domain ? Domains.named(task.project, task.domain) : undefined;

const ruleOf = ({ slug, task, title }: TaskFile): MovedRule => {
  const { domain, project = "" } = task;
  return { address: { project, ...(Workstreams.isDomain(task) ? { domain } : { team: slug }) }, title };
};

const of = ({ domain, team }: TeamMove): MovedRule[] => {
  const from = homeOf(team);
  const to = Domains.named(team.task.project ?? "", domain);
  if (!to || from?.slug === to.slug) return [];
  return [...(from ? [from] : []), to, team].map(ruleOf);
};

const planOf = (rules: MovedRule[]): MovedRulePlan => {
  const [again, kept] = partition(rules, ({ address }) => UneditedRules.is(address));
  return { again, kept };
};

const titlesOf = (rules: MovedRule[]): string => andList(rules.map(({ title }) => title));

const keptWords = (kept: MovedRule[]): string[] =>
  kept.length ? [`The rules of ${titlesOf(kept)} stay as they are, because they may have been edited.`] : [];

const foretold = (rules: MovedRule[]): string => {
  const { again, kept } = planOf(rules);
  const next = again.length ? [`Sidecar then writes the rules of ${titlesOf(again)} again.`] : [];
  return [...next, ...keptWords(kept)].join(" ");
};

const chartOf = (project: string): ChartNames =>
  Domains.all(project)
    .filter(Workstreams.isLive)
    .map((domain) => ({
      name: domain.title,
      note: domain.description ?? "",
      teams: Domains.teamsOf(domain)
        .filter(Workstreams.isLive)
        .map(({ slug, title }) => ({ name: title, note: RuleStore.ownsOf({ project, team: slug }) ?? "" })),
    }));

const fileOf = ({ domain, project, team }: RuleAddress): TaskFile | undefined => {
  if (domain) return Domains.named(project, domain);
  return team ? TaskFiles.open(team) : undefined;
};

const write = async ({ address, title }: MovedRule, signal: AbortSignal): Promise<void> => {
  const file = fileOf(address);
  if (!file) return;
  const { folders, name: project } = Domains.projectOf(address.project);
  const current = chartOf(address.project);
  const home = address.team ? homeOf(file)?.title : undefined;
  const beside = home ? (current.find(({ name }) => name === home)?.teams ?? []) : current;
  const blocks: string[] = [];
  await ScopeWriter.write({
    asked: {
      ...filled({ home, was: RuleStore.loaded(address) }),
      current,
      folders,
      gone: [],
      level: address.team ? "team" : "domain",
      name: title,
      project,
    },
    onLine: (line) => {
      if (line.kind === "block") blocks.push(line.text);
    },
    signal,
  });
  if (signal.aborted || !UneditedRules.is(address)) return;
  const others = beside.map(({ name }) => name).filter((name) => name !== title);
  const text = RuleStore.filledScope({ name: title, note: file.description, others, text: blocks.join("\n\n") });
  RuleStore.write({ address, text });
  UneditedRules.mark(address);
  Events.publish({ topic: "rule.changed", key: "", data: address });
};

const commandOf = ({ domain, project, team }: RuleAddress): string =>
  `\`sidecar rule ${project} ${domain ? `--domain ${domain}` : `--team ${team}`} --from <file>\``;

const tellFailed = async (project: string, missed: Missed[]): Promise<void> => {
  const [first] = missed;
  if (!first) return;
  const rules = missed.map(({ rule }) => rule);
  const titles = titlesOf(rules);
  const commands = andList(rules.map(({ address }) => commandOf(address)));
  const text = `A team moved to another domain, and Sidecar could not write the rules of ${titles} again, because ${errorText(first.error)}. They still say who owned what before the move. Tell the user, and offer to write them yourself with ${commands}.`;
  await Issues.tell({ about: `the rules of ${titles}`, project, text });
};

const start = async (rule: MovedRule): Promise<Missed[]> => {
  const key = UneditedRules.keyOf(rule.address);
  writing.get(key)?.stopper.abort();
  const stopper = new AbortController();
  const { signal } = stopper;
  writing.set(key, { rule, stopper });
  const missed: Missed[] = [];
  await write(rule, signal).catch((error: unknown) => {
    if (signal.aborted) return;
    console.error(`[rule] ${key} was not written again after a move`, error);
    missed.push({ error, rule });
  });
  if (writing.get(key)?.stopper === stopper) writing.delete(key);
  return missed;
};

const startAll = async (project: string, rules: MovedRule[]): Promise<void> =>
  tellFailed(project, (await Promise.all(rules.map(start))).flat());

// A rule still being written was told who owned what before this move, so it starts over too.
const rewrite = (rules: MovedRule[]): string => {
  const { again, kept } = planOf(rules);
  const project = rules[0]?.address.project ?? "";
  const under = [...writing.values()].map(({ rule }) => rule).filter(({ address }) => address.project === project);
  const due = uniqBy([...again, ...under], ({ address }) => UneditedRules.keyOf(address));
  void startAll(project, due).catch((error: unknown) =>
    console.error(`[rule] nobody in ${project} heard that rules were not written`, error),
  );
  const now = again.length ? [`Sidecar is writing the rules of ${titlesOf(again)} again.`] : [];
  return [...now, ...keptWords(kept)].join(" ");
};

export const MovedRules = { foretold, of, rewrite };
