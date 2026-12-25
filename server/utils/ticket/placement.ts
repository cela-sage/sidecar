import { RuleStore } from "../../../lib/rule/store.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { Caller } from "../workstream/caller.ts";
import { Domains } from "../project/domain.ts";
import { TaskPlace } from "../workstream/place.ts";
import { Tickets } from "./fields.ts";

const ASSISTANT: Caller = { who: "YOU", by: "assistant" };

// A team on the ticket is settled, whoever gave it, so a later pass never moves work off a team the user chose.
const isUnplaced = ({ task }: TaskFile): boolean => !task.bug && !task.team && !!task.project;

const ownsLine = (owns?: string): string => (owns ? `owns ${owns}` : "no scope written yet");

const optionsOf = (file: TaskFile): string | undefined => {
  const { project } = file.task;
  if (!project || !isUnplaced(file)) return undefined;
  const lines = Domains.all(project)
    .filter(Workstreams.isLive)
    .flatMap((domain) => [
      `- domain ${domain.slug}, ${domain.title}: ${ownsLine(domain.task.domain ? RuleStore.ownsOf({ project, domain: domain.task.domain }) : undefined)}`,
      ...Domains.teamsOf(domain)
        .filter(Workstreams.isLive)
        .map(
          (team) => `  - team ${team.slug}, ${team.title}: ${ownsLine(RuleStore.ownsOf({ project, team: team.slug }))}`,
        ),
    ]);
  return lines.length ? `Where it can go:\n${lines.join("\n")}` : undefined;
};

const place = (file: TaskFile, given: string): void => {
  const { project } = file.task;
  if (!project || !isUnplaced(file)) return;
  const slug = given.replace(/^#/, "").toLowerCase();
  const domain = Domains.all(project).find((one) => one.slug === slug);
  if (!domain) {
    Tickets.set({ given: file.slug, caller: ASSISTANT, set: { team: slug } });
    return;
  }
  if (domain.task.domain === file.task.domain) return;
  TaskPlace.assign({ given: file.slug, caller: ASSISTANT, project: domain.slug });
};

export const TicketPlacement = { optionsOf, place };
