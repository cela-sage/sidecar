import { readFileSync } from "node:fs";
import { upperFirst } from "es-toolkit";
import * as Events from "../../db/events.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Answer } from "../../../shared/types/question.ts";
import type { HistoryEntry, Said, TaskDecided } from "../../../shared/types/workstream/history.ts";
import type { AskKind, AskThread, TaskAsk, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { QuoteNotes } from "../../../shared/utils/quote/index.ts";
import { mintId } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { OwnPage } from "../artifact/own-page.ts";
import { Threads } from "../comment/thread.ts";
import { deliver, type DeliverOptions } from "../conversation/reach/inbox.ts";
import { Hires } from "../tasks/hires.ts";
import { TaskRecord } from "../tasks/record.ts";
import { Ask, type AskAnswer, type MovedAsk, type PendingAsk } from "./ask.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";
import { TaskHistory } from "./history.ts";

export interface AskInput {
  given: string;
  caller: Caller;
  kind: AskKind;
  text: string;
  options?: Answer[];
  quote?: string;
  thread?: string;
}

export interface WithdrawInput {
  given: string;
  caller: Caller;
  thread?: string;
}

export interface Withdrawn {
  file: TaskFile;
  thread: AskThread;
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

interface Settling {
  answer: AskAnswer;
  said: Said;
  recordedBy?: string;
  resolvedBy: "claude" | "user";
}

interface Settled extends MovedAsk {
  decided: Decided;
}

interface Announcement {
  said: Said;
  thread: string;
}

const HIRE: Answer[] = [{ label: "Approve" }, { label: "Refuse" }];
const H2 = /^##[ \t]+(.+?)[ \t#]*$/;

const { append: record, now, saidBy } = TaskRecord;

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

const raise = ({ given, caller, kind, text, options = [], quote }: AskInput): Asked => {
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
  const { file, move: moved } = blocks ? Ask.move(opened, "blocked") : { file: opened };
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

const settle = (held: PendingAsk, { answer, said, recordedBy, resolvedBy }: Settling): Settled => {
  const { thread } = held;
  const ask = { ...thread.ask, decision: { ...said, ...answer, ...filled({ recordedBy }) } };
  const moved = Ask.resolve(held, { ask, at: said.at, resolvedBy });
  return { ...moved, decided: { file: moved.file, question: Ask.questionOf(thread), ask, text: answer.text } };
};

const revise = ({ given, caller, text, options, thread: n }: AskInput): Asked => {
  const { thread: was, ...held } = Ask.ownOn({ given, caller, ...filled({ n }) });
  const said = saidBy(caller);
  const { verdict: _overtaken, ...ask } = { ...was.ask, ...filled({ options }) };
  const thread: AskThread = { ...was, ask, body: text, updated: said.at };
  Ask.save({ ...held, thread });
  record(held.opened, {
    ...said,
    kind: "ask",
    thread: String(thread.id),
    ask: ask.kind,
    text,
    options: ask.options,
    again: true,
  });
  return { file: held.opened, thread, decisions: decisionsOf(held.opened.slug) };
};

const escalate = (input: AskInput): Asked => (input.thread ? revise(input) : raise(input));

const withdraw = ({ given, caller, thread: n }: WithdrawInput): Withdrawn => {
  const held = Ask.ownOn({ given, caller, ...filled({ n }) });
  const { thread } = held;
  const said = saidBy(caller);
  const { file, move: moved } = Ask.resolve(held, { ask: thread.ask, at: said.at, resolvedBy: "claude" });
  record(file, {
    ...said,
    kind: "withdraw",
    thread: String(thread.id),
    ask: thread.ask.kind,
    text: Ask.questionOf(thread),
    ...filled({ move: moved }),
  });
  return { file, thread };
};

const announce = ({ file, question, ask, text }: Decided, { said, thread }: Announcement): void => {
  if (ask.kind === "hire" && ask.decision?.option === 1) Hires.record({ file, said, text: question });
  Events.publish({ topic: "task.decided", data: { slug: file.slug, thread, text, who: said.who } });
};

const judge = ({ given, caller, verdict, pick, thread: n, settle: settles = false }: JudgeInput): Judged => {
  const held = Ask.on(given, n);
  const { ask } = held.thread;
  const text = verdict.trim();
  const standing = !text && settles ? ask.verdict : undefined;
  if (!text && !standing) throw new Refusal("`judge` needs your verdict in `text`", 2);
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
    Ask.save({ ...held, thread });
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
  if (caller.who !== "YOU" && !recordedBy)
    throw new Refusal(
      `only ${SidecarConfig.user()} decides, so this stays open. If they told you their answer, record their words with \`decide\` and \`told\`. A lead settles what is within its reach with \`judge\` and \`settle\``,
      2,
    );
  if (!words.trim()) throw new Refusal("decide needs an option's number or your own words", 2);
  const held = Ask.on(given, n);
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

// The user's own answer goes out as a reply to the question, so that is how the agent's chat shows it.
const wordsOf = ({ file: { slug }, question, ask, text }: Decided): string => {
  const isHire = ask.kind === "hire";
  const { recordedBy, who = "YOU" } = ask.decision ?? {};
  if (who === "YOU" && !recordedBy) {
    const source = `About ${isHire ? "the hire" : "your question"} on ${slug}:`;
    return QuoteNotes.textOf([{ source, quote: question, note: text }]);
  }
  const by = recordedBy
    ? `${SidecarConfig.userAtStart()}'s decision, as ${recordedBy} recorded their words`
    : `${upperFirst(Workstreams.SETTLER_NAME[Workstreams.settlerOf(who)])} settled it`;
  return `On ${isHire ? "the hire" : "your escalation"} in ${slug}, "${question}". ${by}: ${text}`;
};

const tell = async (
  decided: Decided,
  sender: Pick<DeliverOptions, "from" | "fromPlugin" | "isAnswer" | "isHis"> = {},
): Promise<boolean> => {
  const { from } = decided.ask;
  const key = from ? TaskCaller.anyKeyByTitle(from) : undefined;
  if (!key) return false;
  const sent = await deliver({ key, text: wordsOf(decided), ...sender });
  return sent.delivered;
};

const answer = async (given: Omit<DecideInput, "caller">): Promise<TaskDecided> => {
  const decided = decide({ ...given, caller: { who: "YOU" } });
  const told = await tell(decided, { fromPlugin: OwnPage.ORIGIN, isAnswer: true });
  return { text: decided.text, state: decided.file.task.state, told };
};

export const TaskAsks = { answer, decide, escalate, judge, tell, withdraw };
