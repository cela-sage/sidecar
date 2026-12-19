import { readFileSync } from "node:fs";
import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import { Threads } from "../comment/thread.ts";
import type { HistoryEntry, Move } from "../../../shared/types/workstream/history.ts";
import type {
  AskKind,
  AskThread,
  Project,
  TaskAsk,
  TaskFile,
  TaskState,
  Tester,
  Thread,
  WorkstreamKind,
} from "../../../shared/types/workstream/state.ts";
import { Parts } from "../../../shared/utils/parts.ts";
import { Seated, type NamedWork } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Projects } from "../project/index.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import { Ask } from "./ask.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { Domains } from "../project/domain.ts";
import { Hires } from "../tasks/hires.ts";
import { TaskFiles, type NewTask } from "./file.ts";
import { Renames } from "../tasks/renames.ts";
import { TaskHistory } from "./history.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Reviews } from "../ticket/review.ts";
import { Tickets } from "../ticket/fields.ts";
import { TaskTrash } from "./trash.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { removeSession } from "../conversation/process/removal.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { SidecarConfig } from "../../../lib/config.ts";

export interface StateInput {
  given: string;
  caller: Caller;
  state: TaskState;
  reason?: string;
  on?: string;
  testing?: Tester[];
}

export interface DescribeInput {
  given: string;
  caller: Caller;
  description: string;
}

export interface KindInput {
  given: string;
  caller: Caller;
  kind: WorkstreamKind;
}

export interface CreateInput extends NewTask {
  caller: Caller;
}

export interface DomainInput {
  given: string;
  caller: Caller;
  name: string;
}

interface Landing {
  project: Project;
  domain?: string;
}

export interface AskInput {
  given: string;
  caller: Caller;
  kind: AskKind;
  text: string;
  options?: string[];
  quote?: string;
}

export interface JudgeInput {
  given: string;
  caller: Caller;
  verdict: string;
  pick?: number;
  thread?: string;
  settle?: boolean;
}

export interface Judged {
  file: TaskFile;
  decided?: Decided;
}

export interface DecideInput {
  given: string;
  caller: Caller;
  answer: string;
  thread?: string;
  recordedBy?: string;
}

export interface Asked {
  file: TaskFile;
  thread: AskThread;
  decisions: HistoryEntry[];
}

export interface Decided {
  file: TaskFile;
  question: string;
  ask: TaskAsk;
  text: string;
}

export interface Read {
  file: TaskFile;
  entries: HistoryEntry[];
  asks: AskThread[];
}

const HIRE = ["Approve", "Refuse"];
const H2 = /^##[ \t]+(.+?)[ \t#]*$/;

const uid8 = (): string => crypto.randomUUID().replace(/-/g, "").slice(0, 8);
const { append: record, changed, now, saidBy } = TaskRecord;

const move = (file: TaskFile, now: TaskState): { file: TaskFile; move?: Move } => {
  const was = file.task.state;
  if (was === now) return { file };
  return { file: TaskFiles.restamp(file, { ...file.task, state: now }), move: { was, now } };
};

export interface LaneReachedOptions {
  was: TaskState;
  asked: TaskState;
  caller: Caller;
}

// Archived is the user's mark, so a lead asking for it files the workstream finished and never undoes a mark they gave.
const reached = ({ was, asked, caller }: LaneReachedOptions): TaskState => {
  if (!Workstreams.isArchived(asked) || caller.who === "YOU") return asked;
  return Workstreams.isArchived(was) ? was : "finished";
};

// Landing waits on git, so the stamp is read again before the write and a change made meanwhile survives.
const state = async ({ given, caller, state: asked, reason, on, testing }: StateInput): Promise<TaskFile> => {
  const opened = TaskFiles.open(given);
  if (asked === "todo") Tickets.demandTodo({ file: opened, caller, ...(testing ? { testing } : {}) });
  if (Workstreams.isDomain(opened.task) && Workstreams.closes(asked))
    throw new Refusal(`${opened.slug} is a domain, so it never closes`, 2);
  if (Workstreams.isPermanent(opened.task) && Workstreams.closes(asked))
    throw new Refusal(
      `${opened.slug} is permanent, so it never closes. Say what you finished in its channel, or make it temporary first: sidecar task ${opened.slug} kind temporary`,
      2,
    );
  if (asked === "waiting" && !reason) throw new Refusal("waiting needs --reason, what the task waits for", 2);
  if (!opened.task.project && asked !== "unassigned")
    throw new Refusal(
      `${opened.slug} is on no project, so it cannot be ${asked}. Give it one: sidecar task ${opened.slug} assign <project>`,
      2,
    );
  if (caller.who === "UNSEATED" && (Workstreams.isArchived(asked) || Workstreams.isArchived(opened.task.state)))
    throw TaskCaller.seatless(`archiving ${opened.slug} or bringing it back`);
  if (Workstreams.isArchived(opened.task.state) && !Workstreams.isArchived(asked) && caller.who !== "YOU")
    throw new Refusal(
      `${opened.slug} is archived, which is ${SidecarConfig.user()}'s mark, so only they move it back`,
      2,
    );
  const landed = await Reviews.landing({
    file: opened,
    state: reached({ was: opened.task.state, asked, caller }),
    caller,
  });
  const file = TaskFiles.open(given);
  const was = file.task.state;
  const now = landed.state;
  if (was === now && !reason) return file;
  const tested = now === "todo" && testing ? { testing } : {};
  const task = {
    ...file.task,
    state: now,
    review: landed.review,
    ...tested,
    ...(now === "unassigned" ? { project: undefined } : {}),
  };
  const next = TaskFiles.restamp(file, task);
  record(next, {
    ...saidBy(caller),
    kind: "state",
    move: { was, now },
    ...(reason ? { reason } : {}),
    ...(on ? { on } : {}),
    ...tested,
  });
  return next;
};

// The stamp is an HTML comment read line by line, so a line break or a closing mark would cut it short.
const descriptionOf = (text: string): string => {
  const line = text.trim();
  const max = Workstreams.DESCRIPTION_MAX;
  if (line.includes("\n") || line.includes("-->"))
    throw new Refusal("a description is one line, and holds no -->, since the stamp is a comment", 2);
  if (line.length > max)
    throw new Refusal(`a description is at most ${max} characters, and this runs ${line.length}`, 2);
  return line;
};

const create = ({ title, description = "", kind, bug = false, parent, caller }: CreateInput): TaskFile => {
  const line = descriptionOf(description);
  const file = TaskFiles.create({ title, description: line, kind, bug, ...(parent ? { parent } : {}) });
  if (line) record(file, { ...saidBy(caller), kind: "describe", now: line });
  if (Workstreams.isPermanent(file.task)) record(file, { ...saidBy(caller), kind: "kind", now: "permanent" });
  changed(file);
  return file;
};

const leadsOf = (sessions: LiveSession[], ticket: string | NamedWork): LiveSession[] =>
  sessions.filter(
    (one) =>
      (!one.archived || one.presence === "online") && one.seat?.role === "IC" && Seated.worksOn(one.seat, ticket),
  );

// An Individual Contributor goes the way a conversation's delete takes it, so its process ends while its transcript stays on disk.
const remove = async ({ given, caller }: { given: string; caller: Caller }): Promise<{ stopped: string[] }> => {
  const file = TaskFiles.open(given);
  if (!TaskTrash.holds(file)) throw new Refusal(`${file.slug} lives outside the artifacts, so it stays`, 2);
  const stopped: string[] = [];
  for (const lead of leadsOf(liveSessions(), file)) {
    const outcome = await removeSession(lead.key);
    const done = stopped.length ? `, after stopping ${stopped.join(", ")}` : "";
    if (outcome.refused)
      throw new Refusal(`${lead.name} did not stop: ${outcome.refused}${done}, so the task stays`, 2);
    stopped.push(lead.name ?? lead.key);
  }
  record(file, { ...saidBy(caller), kind: "remove", stopped });
  TaskTrash.trash(file);
  return { stopped };
};

const rename = ({ given, caller, title }: { given: string; caller: Caller; title: string }): TaskFile => {
  const file = TaskFiles.open(given);
  const isOwnChief = caller.who === "EA" && caller.seat?.project === file.task.project;
  if (caller.who !== "YOU" && !isOwnChief && Workstreams.isDomain(file.task))
    throw new Refusal(`a domain is ${SidecarConfig.user()}'s to rename, or its project's Chief of Staff's they ask`, 2);
  if (caller.who !== "YOU" && Workstreams.isTeam(file.task))
    throw new Refusal(
      `a team's name is raised to ${SidecarConfig.user()}: sidecar team rename ${file.slug} "<name>"`,
      2,
    );
  const now = title.trim();
  if (!now || now.includes("\n"))
    throw new Refusal('rename needs the new title in quotes, on one line: rename "<title>"', 2);
  if (now === file.title) return file;
  const next = TaskFiles.retitle(Renames.carry(file, now), now);
  record(next, { ...saidBy(caller), kind: "rename", was: file.title, now });
  return next;
};

const describe = ({ given, caller, description }: DescribeInput): TaskFile => {
  const file = TaskFiles.open(given);
  const now = descriptionOf(description);
  const was = file.description ?? "";
  if (now === was) return file;
  const next = TaskFiles.redescribe(file, now);
  record(next, { ...saidBy(caller), kind: "describe", ...(was ? { was } : {}), ...(now ? { now } : {}) });
  return next;
};

const setKind = ({ given, caller, kind }: KindInput): TaskFile => {
  const file = TaskFiles.open(given);
  if (Workstreams.isDomain(file.task)) throw new Refusal(`${file.slug} is a domain, so it has no workstream kind`, 2);
  if (caller.who !== "YOU" && Workstreams.isTeam(file.task))
    throw new Refusal(`a team ends only through sidecar team dismiss ${file.slug}`, 2);
  if (Workstreams.isPermanent(file.task) === (kind === "permanent")) return file;
  const next = TaskFiles.rekind(file, kind);
  record(next, { ...saidBy(caller), kind: "kind", now: kind });
  return next;
};

const dismissDomain = async ({ given, caller }: { given: string; caller: Caller }): Promise<TaskFile> => {
  const file = Domains.bySlug(given);
  Domains.demandEmpty(file);
  record(TaskFiles.rekind(file, "temporary"), { ...saidBy(caller), kind: "kind", now: "temporary" });
  return state({ given: file.slug, caller, state: "archived" });
};

const seedTeamRule = ({ slug, title }: TaskFile, project: string): void =>
  RuleStore.create({ project, team: slug }, `What every seat of the ${title} team needs to know.`);

const setDomain = ({ given, caller, name }: DomainInput): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isPermanent(file.task)) throw new Refusal(`${file.slug} is temporary, and a team is permanent`, 2);
  const { project } = file.task;
  if (!project) throw new Refusal(`${file.slug} is on no project, so it has no domain to move to`, 2);
  const domain = Domains.named(project, name);
  if (!domain?.task.domain) {
    const known =
      Domains.all(project)
        .map((one) => one.title)
        .join(", ") || "none yet";
    throw new Refusal(`no domain '${name}' on ${project}. One of: ${known}`, 2);
  }
  if (file.task.domain === domain.task.domain) return file;
  const was = file.task.domain && Domains.named(project, file.task.domain)?.title;
  const next = TaskFiles.redomain(file, domain.task.domain);
  seedTeamRule(next, project);
  record(next, { ...saidBy(caller), kind: "domain", ...(was ? { was } : {}), now: domain.title });
  return next;
};

const projectOf = (given: string): Project => {
  const hit = Projects.named(given);
  if (hit) return hit;
  throw new Refusal(
    `no project '${given}'. One of: ${Projects.list()
      .map((one) => one.key)
      .join(", ")}`,
    2,
  );
};

export interface LaneLandingOptions {
  file: TaskFile;
  asked: string;
  caller: Caller;
}

// A workstream takes a domain as it lands on a project, so no agent on it ever sits in none.
const landingOf = ({ file, asked, caller }: LaneLandingOptions): Landing => {
  const named = Domains.all().find((one) => one.slug === asked.toLowerCase());
  if (named?.task.project && named.task.domain)
    return { project: projectOf(named.task.project), domain: named.task.domain };
  const project = projectOf(asked);
  if (file.task.project === project.key && file.task.domain) return { project, domain: file.task.domain };
  const places = Domains.placesOf(project.key);
  const { seat } = caller;
  const own = seat?.role === "DL" && seat.project === project.key ? seat.domain : undefined;
  const [only] = places.words;
  const domain = own ?? (places.words.size === 1 ? only : undefined);
  return domain ? { project, domain } : { project };
};

const assign = ({ given, caller, project }: { given: string; caller: Caller; project: string }): TaskFile => {
  const file = TaskFiles.open(given);
  const landing = landingOf({ file, asked: project, caller });
  const domain = landing.domain ?? "";
  const moves = domain !== (file.task.domain ?? "");
  const leaves = landing.project.key !== file.task.project;
  const isPermanent = Workstreams.isPermanent(file.task);
  if ((moves || leaves) && isPermanent && file.task.domain)
    throw new Refusal(
      `${file.slug} is permanent, so it stays in its project and its domain moves with sidecar team move ${file.slug} --domain <d>`,
      2,
    );
  const was = file.task.state;
  const now = was === "unassigned" ? "backlog" : was;
  const stamped = TaskFiles.restamp(file, { ...file.task, project: landing.project.key, state: now });
  const next = moves ? TaskFiles.redomain(stamped, domain) : stamped;
  if (moves && isPermanent) seedTeamRule(next, landing.project.key);
  if (leaves || was !== now)
    record(next, {
      ...saidBy(caller),
      kind: "assign",
      project: landing.project.key,
      ...(was === now ? {} : { move: { was, now } }),
    });
  if (moves && domain) {
    const before = file.task.domain ? Domains.named(landing.project.key, file.task.domain)?.title : undefined;
    const after = Domains.named(landing.project.key, domain)?.title ?? domain;
    record(next, { ...saidBy(caller), kind: "domain", ...(before ? { was: before } : {}), now: after });
  }
  return next;
};

const sectionOf = (text: string, quote: string): string | undefined => {
  const at = text.indexOf(quote);
  if (at < 0) return undefined;
  const headings = text
    .slice(0, at)
    .split("\n")
    .flatMap((line) => H2.exec(line)?.[1] ?? []);
  return headings.at(-1);
};

const asksOf = (threads: Thread[]): AskThread[] =>
  threads.flatMap((one) => {
    const ask = Ask.parse(one.ask);
    return ask ? [{ ...one, ask }] : [];
  });

const decisionsOf = (slug: string): HistoryEntry[] =>
  TaskHistory.read(slug).filter((entry) => entry.kind === "answer" || (entry.kind === "decide" && entry.who === "YOU"));

const escalate = ({ given, caller, kind, text, options = [], quote }: AskInput): Asked => {
  const opened = TaskFiles.open(given);
  const doc = Threads.read(opened.path);
  const at = now();
  const label = quote ? sectionOf(readFileSync(opened.path, "utf8"), quote) : undefined;
  const ask: TaskAsk = {
    kind,
    ...(caller.from ? { from: caller.from } : {}),
    options: kind === "hire" ? HIRE : options,
  };
  const thread: AskThread = {
    id: uid8(),
    n: Math.max(0, ...doc.threads.map((one) => Number(one.n) || 0)) + 1,
    by: "claude",
    at,
    updated: at,
    body: text,
    status: "open",
    ...(quote ? { anchor: { quote, ...(label ? { label } : {}) } } : {}),
    replies: [],
    ask,
  };
  Threads.write(opened.path, { ...doc, updated: at, threads: [...doc.threads, thread] });
  const blocks = kind === "escalation" && !!opened.task.project && !Workstreams.isArchived(opened.task.state);
  const { file, move: moved } = blocks ? move(opened, "blocked") : { file: opened };
  TaskHistory.append(file.slug, {
    ...saidBy(caller),
    kind: "ask",
    thread: String(thread.id),
    ask: kind,
    text,
    options: ask.options,
    ...(moved ? { move: moved } : {}),
  });
  Events.publish({
    topic: "task.escalated",
    data: { slug: file.slug, title: file.title, thread: String(thread.id), kind, question: text },
  });
  return { file, thread, decisions: decisionsOf(file.slug) };
};

const pending = (threads: Thread[], n?: string): AskThread => {
  const asks = asksOf(threads);
  const [newest] = asks
    .filter((one) => one.status !== "resolved")
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
  const hit = n ? asks.find((one) => String(one.n) === n || one.id === n) : newest;
  if (!hit)
    throw new Refusal(n ? `no escalation or hire #${n} on this task` : "nothing on this task waits on a decision", 2);
  if (hit.status === "resolved") throw new Refusal(`#${n} is settled already${settledBy(hit.ask.decision)}`, 2);
  return hit;
};

const settledBy = (decision: TaskAsk["decision"]): string => {
  if (decision?.recordedBy) return ` on ${SidecarConfig.user()}'s word`;
  return decision?.who === "DL" ? " by the Domain Lead" : "";
};

const replace = (threads: Thread[], thread: Thread): Thread[] =>
  threads.map((one) => (one.id === thread.id ? thread : one));

const pickOf = (options: string[], given?: number): number | undefined => {
  if (!given) return undefined;
  if (!Number.isInteger(given) || given < 1 || given > options.length)
    throw new Refusal(options.length ? `pick one of 1 to ${options.length}` : "this one has no options to pick", 2);
  return given;
};

export interface LaneAnswerOptions {
  ask: TaskAsk;
  question: string;
  answer: string;
}

const answerOf = ({ ask, question, answer }: LaneAnswerOptions): { text: string; option?: number } => {
  const option = /^\d+$/.test(answer.trim()) ? pickOf(ask.options, Number(answer)) : undefined;
  if (!option) return { text: answer.trim() };
  if (ask.kind === "hire") return { text: `${option === 1 ? "Approved" : "Refused"}: ${question}`, option };
  return { text: ask.options[option - 1] ?? answer, option };
};

export interface LaneUnblockedOptions {
  opened: TaskFile;
  threads: Thread[];
  thread: AskThread;
}

const unblocked = ({ opened, threads, thread }: LaneUnblockedOptions): { file: TaskFile; move?: Move } => {
  const stillBlocked = asksOf(threads).some((one) => one.status !== "resolved" && one.ask.kind === "escalation");
  const unblocks = thread.ask.kind === "escalation" && opened.task.state === "blocked" && !stillBlocked;
  return unblocks ? move(opened, "running") : { file: opened };
};

// Bare, --settle settles the verdict already standing, so an Individual Contributor can close one the Domain Lead judged.
const judge = ({ given, caller, verdict, pick, thread: n, settle = false }: JudgeInput): Judged => {
  const opened = TaskFiles.open(given);
  const doc = Threads.read(opened.path);
  const thread = pending(doc.threads, n);
  const at = now();
  const said = verdict.trim();
  const standing = !said && settle ? thread.ask.verdict : undefined;
  if (!said && !standing) throw new Refusal('judge needs the verdict in quotes: judge "<verdict>" --pick <n>', 2);
  const chosen = pickOf(thread.ask.options, pick ?? standing?.pick);
  const judged = standing ?? {
    ...(caller.from ? { from: caller.from } : {}),
    text: said,
    ...(chosen ? { pick: chosen } : {}),
    at,
  };
  const question = String(thread.body ?? "");
  const { text, option } = chosen
    ? answerOf({ ask: thread.ask, question, answer: String(chosen) })
    : { text: judged.text };
  const lead: Caller = { who: "DL", ...(judged.from ? { from: judged.from } : {}) };
  const ask: TaskAsk = {
    ...thread.ask,
    verdict: judged,
    ...(settle ? { decision: { ...saidBy(lead), text, ...(option ? { option } : {}), at } } : {}),
  };
  const threads = replace(doc.threads, {
    ...thread,
    ask,
    updated: at,
    ...(settle ? { status: "resolved", resolvedBy: "claude" } : {}),
  });
  Threads.write(opened.path, { ...doc, updated: at, threads });
  const { file, move: moved } = settle ? unblocked({ opened, threads, thread }) : { file: opened };
  record(file, {
    ...saidBy(caller),
    kind: "judge",
    thread: String(thread.id),
    text: judged.text,
    ...(chosen ? { pick: chosen } : {}),
    ...(settle ? { settled: true as const } : {}),
    ...(moved ? { move: moved } : {}),
  });
  if (!settle) return { file };
  if (thread.ask.kind === "hire" && option === 1) Hires.record({ file, said: saidBy(lead), text: question });
  Events.publish({ topic: "task.decided", data: { slug: file.slug, thread: String(thread.id), text, who: lead.who } });
  return { file, decided: { file, question, ask, text } };
};

const decide = ({ given, caller, answer, thread: n, recordedBy }: DecideInput): Decided => {
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("deciding");
  if (caller.who !== "YOU" && !recordedBy)
    throw new Refusal(
      `only ${SidecarConfig.user()} decides, so this stays open. If they told you their answer, record their words with decide --told "<their words>". A Domain Lead settles what is within its reach with judge --settle`,
      2,
    );
  if (!answer.trim()) throw new Refusal("decide needs an option's number or your own words", 2);
  const opened = TaskFiles.open(given);
  const doc = Threads.read(opened.path);
  const thread = pending(doc.threads, n);
  const question = String(thread.body ?? "");
  const { text, option } = answerOf({ ask: thread.ask, question, answer });
  const at = now();
  const marked = recordedBy ? { recordedBy } : {};
  const ask: TaskAsk = {
    ...thread.ask,
    decision: { ...saidBy(caller), text, ...(option ? { option } : {}), ...marked, at },
  };
  const threads = replace(doc.threads, {
    ...thread,
    ask,
    status: "resolved",
    resolvedBy: recordedBy ? "claude" : "user",
    updated: at,
  });
  Threads.write(opened.path, { ...doc, updated: at, threads });
  const { file, move: moved } = unblocked({ opened, threads, thread });
  TaskHistory.append(file.slug, {
    ...saidBy(caller),
    kind: "decide",
    thread: String(thread.id),
    ask: thread.ask.kind,
    text,
    ...(option ? { option } : {}),
    ...marked,
    ...(moved ? { move: moved } : {}),
  });
  if (thread.ask.kind === "hire" && option === 1) Hires.record({ file, said: saidBy(caller), text: question });
  Events.publish({
    topic: "task.decided",
    data: { slug: file.slug, thread: String(thread.id), text, who: caller.who },
  });
  return { file, question, ask, text };
};

const tell = async (
  { file, question, ask, text }: Decided,
  sender: Pick<DeliverOptions, "from" | "fromPlugin" | "isHis"> = {},
): Promise<boolean> => {
  const key = ask.from ? TaskCaller.anyKeyByTitle(ask.from) : undefined;
  if (!key) return false;
  const what = ask.kind === "hire" ? "the hire" : "your escalation";
  const { recordedBy, who } = ask.decision ?? {};
  const settler = who === "DL" ? "The Domain Lead settled it" : "My decision";
  const by = recordedBy ? `${SidecarConfig.userAtStart()}'s decision, as ${recordedBy} recorded their words` : settler;
  const sent = await deliver({ key, text: `On ${what} in ${file.slug}, "${question}". ${by}: ${text}`, ...sender });
  return sent.delivered;
};

export interface Heard {
  caller: Caller;
  kind: "turn" | "message";
  text: string;
  slug?: string;
}

// A probe's conversation is a throwaway the probe sweeps, so nothing it says or is told lands in a real workstream's history.
const hearersOf = ({ caller: { seat }, kind, slug }: Heard): TaskFile[] => {
  if (seat?.probe) return [];
  if (slug && kind === "message") return TaskFiles.all().filter((one) => one.slug === slug);
  if (seat?.role !== "IC") return [];
  return TaskFiles.all().filter((one) => Seated.worksOn(seat, one));
};

const noLead = ({ slug, why }: { slug: string; why: string }): void => {
  const file = TaskFiles.all().find((one) => one.slug === slug);
  if (file) record(file, { at: now(), who: "YOU", kind: "no-lead", why });
};

const heard = (given: Heard): TaskFile[] => {
  const { caller, kind, text } = given;
  if (!caller.from || !text.trim()) return [];
  const tasks = hearersOf(given);
  for (const file of tasks) {
    const at = now();
    const said = text.trim();
    record(
      file,
      kind === "turn"
        ? { at, who: "IC", from: caller.from, kind: "turn", text: said }
        : {
            at,
            who: "YOU",
            kind: "message",
            text: said,
            to: caller.from,
            ...(caller.seat?.role ? { role: caller.seat.role } : {}),
          },
    );
  }
  return tasks;
};

const edited = ({ file, before, after }: { file: TaskFile; before: string; after: string }): void => {
  const parts = Parts.changed(before, after);
  if (parts.length) record(file, { at: now(), who: "YOU", kind: "content", parts });
};

const read = ({ given, caller }: { given: string; caller: Caller }): Read => {
  const file = TaskFiles.open(given);
  const entries = TaskHistory.read(file.slug);
  if (caller.who === "DL") TaskHistory.append(file.slug, { ...saidBy(caller), kind: "read" });
  return { file, entries, asks: asksOf(Threads.read(file.path).threads) };
};

export const TaskLane = {
  asksOf,
  assign,
  create,
  decide,
  descriptionOf,
  edited,
  escalate,
  heard,
  judge,
  read,
  leadsOf,
  noLead,
  remove,
  describe,
  dismissDomain,
  rename,
  setDomain,
  setKind,
  state,
  tell,
};
