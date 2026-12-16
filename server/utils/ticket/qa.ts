import { dirname, join } from "node:path";
import * as Events from "../../db/events.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { QaSeat } from "../../../shared/utils/qa.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Agent } from "../model/agent.ts";
import { Projects } from "../project/index.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { BRIEF_CLOSING } from "../conversation/reach/marker.ts";
import { removeSession } from "../conversation/process/removal.ts";
import { Roles } from "../conversation/process/role.ts";
import { Seating } from "../team/seating.ts";
import { Seats } from "../team/seats.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { HeldChanges } from "../tasks/held-changes.ts";

const TOPICS: Topic[] = ["task.changed", "conversation.changed"];
const RETRY_MS = 60_000;
const RULE_MS = 10 * 60_000;
const LINE = 500_000;
const RULE_TOOLS = ["Read", "Glob", "Grep"];
const RULE_SYSTEM =
  "You write the team rule of a QA team in Sidecar, a file its agents load before they test a ticket. You read the project's folders with your tools and never change a file.";

const tried = new Map<string, number>();
const making = new Set<string>();
const busy = new Set<string>();
const told = new Set<string>();
let offset: number | undefined;
let isSweeping = false;

const isDue = (id: string): boolean => Date.now() - (tried.get(id) ?? 0) >= RETRY_MS;

const isAtQa = ({ task }: TaskFile): boolean =>
  Workstreams.isTicket(task) && task.state === "review" && task.review === "qa";

const isQaTeam = ({ title, task }: TaskFile): boolean =>
  title === QaSeat.TEAM && Workstreams.isTeam(task) && !Workstreams.isArchived(task.state);

const handoffOf = ({ path, slug }: TaskFile): string => join(dirname(path), `${Workstreams.handoffOf(slug)}.md`);

const ruleAsk = (project: Project, domain: string): string =>
  [
    `Write the team rule of QA, the team of the ${domain} domain of the project ${project.name}. Each of its agents tests one ticket at its QA step, against the ticket's description and its handoff, and then passes it or sends it back.`,
    "Read the project's folders first: its CLAUDE.md files, its package.json scripts or Makefile, and its README.",
    "The rule names the gates a QA agent runs, with the real commands, how to start the app to try a ticket for real, and the Definition of done from the project's CLAUDE.md. It says a QA agent never judges how a screen looks, because visual checks stay the user's, and that it never edits the project.",
    `Answer with the rule's Markdown only, under ${RuleStore.MAX_CHARS - 1000} characters, in this shape: a first line "# QA", then a line "**Owns:** " and what the team owns, then "## Rules" and one bullet per rule. Call the user "the user", never by a name.`,
  ].join("\n\n");

// The team lands only once its rule is in hand, so a run that fails makes nothing and the next sweep tries again.
const makeTeam = async (ticket: TaskFile): Promise<void> => {
  const { project: key, domain } = ticket.task;
  const project = key ? Projects.named(key) : undefined;
  if (!project || !domain) return;
  const id = `team:${project.key}/${domain}`;
  if (making.has(id) || !isDue(id)) return;
  making.add(id);
  tried.set(id, Date.now());
  try {
    const reply = await Agent.talk({
      model: "sonnet",
      effort: "high",
      prompt: ruleAsk(project, domain),
      system: RULE_SYSTEM,
      cwd: project.folder,
      addDirs: project.folders,
      tools: RULE_TOOLS,
      timeoutMs: RULE_MS,
    });
    const text = reply.text.trim();
    if (!text.startsWith("# ") || text.length > RuleStore.MAX_CHARS)
      throw new Error(`the rule came back ${text.length} characters long, not a rule`);
    if (Domains.teamsOf(ticket).some(isQaTeam)) return;
    HeldChanges.land({ kind: "new", name: QaSeat.TEAM, project: project.key, domain, scope: text });
    tried.delete(id);
  } finally {
    making.delete(id);
  }
};

const briefOf = (ticket: TaskFile): string =>
  [
    `Test the ticket ${ticket.slug} at its QA step: "${ticket.title}". Its description is ${ticket.path}, with its Done when, and its handoff is ${handoffOf(ticket)}.`,
    `Run its checks and your team's gates, then run sidecar task ${ticket.slug} pass "<what you ran>" or sidecar task ${ticket.slug} back "<what is wrong>".`,
    BRIEF_CLOSING,
  ].join(" ");

const start = async (ticket: TaskFile, team: TaskFile): Promise<void> => {
  const project = ticket.task.project ? Projects.named(ticket.task.project) : undefined;
  if (!project || !isDue(ticket.slug)) return;
  tried.set(ticket.slug, Date.now());
  const ran = await Roles.launch({
    seat: { role: "IC", ...Seating.placeOf(team, "IC"), ticket: ticket.slug },
    agent: Roles.flagOf(QaSeat.AGENT),
    cwd: project.folder,
    prompt: briefOf(ticket),
    by: "YOU",
    model: "opus",
    effort: "xhigh",
  });
  if ("failed" in ran) return console.error(`[qa] ${ticket.slug} got no QA agent: ${ran.failed}`);
  if (ran.key) Seats.allocate({ key: ran.key, tokens: LINE, slug: ticket.slug });
};

const send = async (agent: LiveSession, text: string): Promise<void> => {
  if (!isDue(agent.key)) return;
  tried.set(agent.key, Date.now());
  const sent = await deliver({ key: agent.key, text });
  if (sent.delivered) tried.delete(agent.key);
};

const returned = (ticket: TaskFile): string =>
  `${ticket.slug} is back at its QA step with its handoff written again: ${handoffOf(ticket)}. Test it again, what you sent back first, then pass it or send it back. ${BRIEF_CLOSING}`;

const once = async (key: string, act: () => Promise<unknown>): Promise<void> => {
  if (busy.has(key)) return;
  busy.add(key);
  await act()
    .catch((error: unknown) => console.error(`[qa] ${key}`, error))
    .finally(() => busy.delete(key));
};

const stopTesting = async (agent: LiveSession, slug: string): Promise<void> => {
  const last = TaskHistory.read(slug).findLast((entry) => entry.kind === "review");
  if (last?.kind !== "review" || last.step !== "qa" || last.who !== "YOU") return;
  const id = `${agent.key}:${last.at}`;
  if (told.has(id)) return;
  told.add(id);
  const did = last.verdict === "pass" ? "approved" : "sent back";
  await deliver({
    key: agent.key,
    text: `The user ${did} the QA step of ${slug}, so stop testing it and end your turn in one line.`,
  });
};

const tend = async (agent: LiveSession, ticket: TaskFile | undefined): Promise<void> => {
  if (!ticket || Workstreams.isArchived(ticket.task.state))
    return once(agent.key, async () => {
      const removed = await removeSession(agent.key);
      if (removed.refused) throw new Error(`was not removed: ${removed.refused}`);
      Seats.release(agent.key);
    });
  if (isAtQa(ticket)) {
    if (agent.presence !== "online") await send(agent, returned(ticket));
    return;
  }
  if (agent.presence !== "online") return;
  if (isIdle(agent)) return once(agent.key, () => Lifecycle.kill(agent.key));
  await stopTesting(agent, ticket.slug);
};

const tendAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  const agents = liveSessions({ scope: "seated" }).filter((one) => !!Seated.testsOf(one.seat));
  const slugOf = (agent: LiveSession): string | undefined => Seated.testsOf(agent.seat);
  for (const agent of agents)
    await tend(
      agent,
      files.find((one) => one.slug === slugOf(agent)),
    );
  for (const ticket of files.filter(isAtQa)) {
    if (agents.some((agent) => slugOf(agent) === ticket.slug)) continue;
    const team = Domains.teamsOf(ticket).find(isQaTeam);
    if (!team) {
      void makeTeam(ticket).catch((error: unknown) => console.error(`[qa] no QA team for ${ticket.slug}`, error));
      continue;
    }
    await start(ticket, team).catch((error: unknown) =>
      console.error(`[qa] ${ticket.slug} could not get its QA agent`, error),
    );
  }
};

const sweep = async (): Promise<void> => {
  if (isSweeping) return;
  const isFirst = !offset;
  const slice = Events.read((offset ??= Events.end()), TOPICS);
  offset = slice.offset;
  if (!isFirst && !slice.events.length) return;
  isSweeping = true;
  await tendAll().finally(() => (isSweeping = false));
};

export const QaSweep = { sweep };
