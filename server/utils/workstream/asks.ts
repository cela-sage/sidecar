import { readFileSync } from "node:fs";
import { upperFirst } from "es-toolkit";
import * as Events from "../../db/events.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { HistoryEntry, Move, Said, TaskDecided } from "../../../shared/types/workstream/history.ts";
import type {
  AskKind,
  AskThread,
  TaskAsk,
  TaskFile,
  TaskState,
  Thread,
} from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { Threads } from "../comment/thread.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import { Hires } from "../tasks/hires.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Ask, type AskAnswer } from "./ask.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";
import { TaskHistory } from "./history.ts";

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
  thread: AskThread;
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

interface Moved {
  file: TaskFile;
  move?: Move;
}

interface Pending {
  opened: TaskFile;
  threads: Thread[];
  thread: AskThread;
}

interface Settling {
  answer: AskAnswer;
  said: Said;
  recordedBy?: string;
  resolvedBy: "claude" | "user";
}

interface Settled extends Moved {
  decided: Decided;
}

interface Announcement {
  said: Said;
  thread: string;
}

const HIRE = ["Approve", "Refuse"];
const H2 = /^##[ \t]+(.+?)[ \t#]*$/;

const { append: record, now, saidBy } = TaskRecord;

const move = (file: TaskFile, now: TaskState): Moved => {
  const was = file.task.state;
  if (was === now) return { file };
  return { file: TaskFiles.restamp(file, { ...file.task, state: now }), move: { was, now } };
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

const decisionsOf = (slug: string): HistoryEntry[] =>
  TaskHistory.read(slug).filter((entry) => entry.kind === "answer" || (entry.kind === "decide" && entry.who === "YOU"));

const escalate = ({ given, caller, kind, text, options = [], quote }: AskInput): Asked => {
  const opened = TaskFiles.open(given);
  const threads = Threads.read(opened.path);
  const at = now();
  const label = quote ? sectionOf(readFileSync(opened.path, "utf8"), quote) : undefined;
  const ask: TaskAsk = {
    kind,
    ...filled({ from: caller.from }),
    options: kind === "hire" ? HIRE : options,
  };
  const thread: AskThread = {
    id: mintId(8),
    n: Math.max(0, ...threads.map((one) => Number(one.n) || 0)) + 1,
    by: "claude",
    at,
    updated: at,
    body: text,
    status: "open",
    ...(quote ? { anchor: { quote, ...filled({ label }) } } : {}),
    replies: [],
    ask,
  };
  Threads.write(opened.path, [...threads, thread]);
  const blocks = kind === "escalation" && !!opened.task.project && !Workstreams.isArchived(opened.task.state);
  const { file, move: moved } = blocks ? move(opened, "blocked") : { file: opened };
  TaskHistory.append(file.slug, {
    ...saidBy(caller),
    kind: "ask",
    thread: String(thread.id),
    ask: kind,
    text,
    options: ask.options,
    ...filled({ move: moved }),
  });
  Events.publish({
    topic: "task.escalated",
    data: { slug: file.slug, title: file.title, thread: String(thread.id), kind, question: text },
  });
  return { file, thread, decisions: decisionsOf(file.slug) };
};

const pendingOn = (given: string, n?: string): Pending => {
  const opened = TaskFiles.open(given);
  const threads = Threads.read(opened.path);
  return { opened, threads, thread: Ask.pending(threads, n) };
};

const save = ({ opened, threads, thread }: Pending): Thread[] => {
  const saved = threads.map((one) => (one.id === thread.id ? thread : one));
  Threads.write(opened.path, saved);
  return saved;
};

// The last escalation settled lets the workstream run again.
const settle = ({ opened, threads, thread }: Pending, { answer, said, recordedBy, resolvedBy }: Settling): Settled => {
  const decision = { ...said, ...answer, ...filled({ recordedBy }) };
  const ask = { ...thread.ask, decision };
  const saved = save({
    opened,
    threads,
    thread: { ...thread, ask, status: "resolved", resolvedBy, updated: said.at },
  });
  const isStillBlocked = Ask.of(saved).some((one) => one.status !== "resolved" && one.ask.kind === "escalation");
  const unblocks = ask.kind === "escalation" && opened.task.state === "blocked" && !isStillBlocked;
  const moved = unblocks ? move(opened, "running") : { file: opened };
  return { ...moved, decided: { file: moved.file, question: Ask.questionOf(thread), ask, text: answer.text } };
};

const announce = ({ file, question, ask, text }: Decided, { said, thread }: Announcement): void => {
  if (ask.kind === "hire" && ask.decision?.option === 1) Hires.record({ file, said, text: question });
  Events.publish({ topic: "task.decided", data: { slug: file.slug, thread, text, who: said.who } });
};

// Bare, --settle settles the verdict already standing, so an Individual Contributor can close one its lead judged.
const judge = ({ given, caller, verdict, pick, thread: n, settle: settles = false }: JudgeInput): Judged => {
  const held = pendingOn(given, n);
  const { ask } = held.thread;
  const text = verdict.trim();
  const standing = !text && settles ? ask.verdict : undefined;
  if (!text && !standing) throw new Refusal('judge needs the verdict in quotes: judge "<verdict>" --pick <n>', 2);
  const chosen = Ask.pickOf(ask.options, pick ?? standing?.pick);
  const said = saidBy(caller);
  const judged = standing ?? {
    who: Workstreams.settlerOf(caller.who),
    ...filled({ from: caller.from }),
    text,
    ...filled({ pick: chosen }),
    at: said.at,
  };
  const thread = { ...held.thread, ask: { ...ask, verdict: judged }, updated: said.at };
  const id = String(thread.id);
  const entry = { ...said, kind: "judge" as const, thread: id, text: judged.text, ...filled({ pick: chosen }) };
  if (!settles) {
    save({ ...held, thread });
    record(held.opened, entry);
    return { file: held.opened, thread };
  }
  const lead = saidBy({ who: Workstreams.settlerOf(judged.who), ...filled({ from: judged.from }) });
  const answer = chosen ? Ask.answerOf(thread, String(chosen)) : { text: judged.text };
  const { file, move: moved, decided } = settle({ ...held, thread }, { answer, said: lead, resolvedBy: "claude" });
  record(file, { ...entry, settled: true, ...filled({ move: moved }) });
  announce(decided, { said: lead, thread: id });
  return { file, thread, decided };
};

const decide = ({ given, caller, answer: words, thread: n, recordedBy }: DecideInput): Decided => {
  if (caller.who === "UNSEATED") throw TaskCaller.seatless("deciding");
  if (caller.who !== "YOU" && !recordedBy)
    throw new Refusal(
      `only ${SidecarConfig.user()} decides, so this stays open. If they told you their answer, record their words with decide --told "<their words>". A lead settles what is within its reach with judge --settle`,
      2,
    );
  if (!words.trim()) throw new Refusal("decide needs an option's number or your own words", 2);
  const held = pendingOn(given, n);
  const answer = Ask.answerOf(held.thread, words);
  const said = saidBy(caller);
  const {
    file,
    move: moved,
    decided,
  } = settle(held, { answer, said, ...filled({ recordedBy }), resolvedBy: recordedBy ? "claude" : "user" });
  const thread = String(held.thread.id);
  TaskHistory.append(file.slug, {
    ...said,
    kind: "decide",
    thread,
    ask: held.thread.ask.kind,
    ...answer,
    ...filled({ recordedBy, move: moved }),
  });
  announce(decided, { said, thread });
  return decided;
};

const tell = async (
  { file, question, ask, text }: Decided,
  sender: Pick<DeliverOptions, "from" | "fromPlugin" | "isHis"> = {},
): Promise<boolean> => {
  const key = ask.from ? TaskCaller.anyKeyByTitle(ask.from) : undefined;
  if (!key) return false;
  const what = ask.kind === "hire" ? "the hire" : "your escalation";
  const { recordedBy, who } = ask.decision ?? {};
  const isMine = !who || who === "YOU";
  const settler = isMine
    ? "My decision"
    : `${upperFirst(Workstreams.SETTLER_NAME[Workstreams.settlerOf(who)])} settled it`;
  const by = recordedBy ? `${SidecarConfig.userAtStart()}'s decision, as ${recordedBy} recorded their words` : settler;
  const sent = await deliver({ key, text: `On ${what} in ${file.slug}, "${question}". ${by}: ${text}`, ...sender });
  return sent.delivered;
};

/** Settles an ask with the answer the user gave in the app, and tells whoever asked. */
const answer = async (given: Omit<DecideInput, "caller">): Promise<TaskDecided> => {
  const decided = decide({ ...given, caller: { who: "YOU" } });
  const told = await tell(decided, { fromPlugin: OwnPage.ORIGIN });
  return { text: decided.text, state: decided.file.task.state, told };
};

export const TaskAsks = { answer, decide, escalate, judge, tell };
