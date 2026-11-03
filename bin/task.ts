import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { Refusal } from "../lib/sidecar/refusal.ts";
import { TaskState, WorkstreamKind } from "../shared/types/task.ts";
import type { HistoryEntry } from "../shared/types/history.ts";
import { HistoryLines } from "../shared/utils/history.ts";
import { Workstreams } from "../shared/utils/workstream.ts";
import { TaskCaller, type Caller } from "../server/utils/tasks/caller.ts";
import { TaskLane, type AskThread, type Decided } from "../server/utils/tasks/lane.ts";
import { TaskNotice } from "../server/utils/tasks/notice.ts";
import { ChannelVerbs } from "./channel.ts";
import { clock } from "./clock.ts";

export const TASK_USAGE = `usage: sidecar task new "<title>" | sidecar task <slug> [verb]
  new "<title>" [--description "<line>"] [--permanent]
                             write an unassigned task with the four parts as headings, and print its slug
  (no verb)                  where it stands: its state, what waits on a decision, your decisions, the history
  state <state> [--reason "why"] [--on "who"]
                             set its state, one of ${TaskState.join(", ")}; waiting needs --reason
  assign <project>           put it on a project
  rename "<title>"           retitle it, keeping its slug, so every link to it holds
  describe "<line>" | --clear
                             set or clear its one-line description, at most ${Workstreams.DESCRIPTION_MAX} characters, which the channel's topic and
                             the tree row's tip show
  kind permanent|temporary   a permanent workstream abstracts a part of the project and never closes; a temporary one,
                             the default, is a spinoff that closes when it ships
  escalate "<question>" [--options "first option" --options "second" | --options a,b] [--quote "the text it is about"]
                             ask the user: a red thread on the task, blocked, and a notification on his Mac;
                             each of several --options is one option whatever its commas, a,b splits only one-word
                             options, and one value holding a comma and a space is refused
  hire "<who, why, tier>"    propose a specialist, which the user approves or refuses like an escalation
  judge "<verdict>" [--pick <n>] [--thread <n>] [--settle]
                             the Domain Lead's read of the open escalation and its pick, which waits on the user;
                             --settle settles one within the Domain Lead's reach as its decision, and the
                             conversation that asked hears it; judge --settle alone settles the standing verdict
  decide <n|"words"> [--thread <n>]
                             settle it, and the conversation that asked hears the decision
  done                       an Individual Contributor's work on a temporary workstream is finished and waits on the user's
                             mark; only the user's own terminal, the status strip or the tree row's menu archives it; it
                             refuses on a permanent workstream, which never closes
  post "<text>" [--thread <id> [--broadcast]]
                             say it in the task's channel, or in a thread with --thread, and with --broadcast also in
                             the channel itself; no @ notifies no one,
                             @<name> or @<key> interrupts that member, @all every member online, @boss raises it to
                             the user
  react <id> <emoji|:shortcode:> [--remove]
                             react to a post with any emoji, which does nothing when you already did, and --remove takes
                             yours back; 🙋 takes a post, and the reply names who took it first
  channel [--new] [--upto <id>] [--json]
                             read the channel, only what is new since your last read with --new, with the reactions the user
                             left on your posts that did not reach you; outside the channel, --upto the message that mentioned you is your one read
  invite <@name|key>         make an agent a guest of the channel, which keeps its own title and workstream; the user,
                             the Assistant or the channel's Domain Lead only
  uninvite <@name|key>       take a guest out of the channel again
Every verb but post, react, channel, invite and uninvite lands in the task's history, which Individual Contributor turns join on their own.`;

interface Run {
  slug: string;
  words: string[];
  values: Values;
  address: string;
}

type Values = Partial<
  Record<"reason" | "on" | "quote" | "pick" | "thread" | "heard" | "upto" | "description", string>
> & {
  options?: string[];
  json?: boolean;
  settle?: boolean;
  new?: boolean;
  broadcast?: boolean;
  clear?: boolean;
  permanent?: boolean;
  remove?: boolean;
};

const OPTIONS = {
  reason: { type: "string" },
  on: { type: "string" },
  quote: { type: "string" },
  options: { type: "string", multiple: true },
  pick: { type: "string" },
  thread: { type: "string" },
  heard: { type: "string" },
  upto: { type: "string" },
  description: { type: "string" },
  json: { type: "boolean" },
  settle: { type: "boolean" },
  new: { type: "boolean" },
  broadcast: { type: "boolean" },
  clear: { type: "boolean" },
  permanent: { type: "boolean" },
  remove: { type: "boolean" },
} as const;

const caller = (): Caller => TaskCaller.of(process.env.CLAUDE_CODE_SESSION_ID);

const lineOf = (entry: HistoryEntry): string => {
  const { lead, text } = HistoryLines.of(entry);
  const said = `${lead}${text}`.split("\n")[0] ?? "";
  return `  ${clock(entry.at).padEnd(13)} ${entry.who.padEnd(4)} ${said.length > 110 ? `${said.slice(0, 109)}…` : said}`;
};

// A lone value with a comma and a space is several options run together, which would draw as one button that answers them all.
const optionsOf = (given: string[] = []): string[] => {
  if (given.length === 1 && given[0]?.includes(", "))
    throw new Refusal("--options got one value holding a comma and a space, so pass one --options per option", 2);
  const words = given.length === 1 ? (given[0] ?? "").split(",").map((one) => one.trim()) : [];
  const isShorthand = words.length > 1 && words.every((one) => !/\s/.test(one));
  return (isShorthand ? words : given).map((one) => one.trim()).filter(Boolean);
};

const askLines = (thread: AskThread): string[] => {
  const { ask } = thread;
  const pick = ask.verdict?.pick;
  return [
    `  #${String(thread.n)} ${ask.kind}${ask.from ? ` from ${ask.from}` : ""}: ${String(thread.body)}`,
    ...(ask.verdict ? [`     the Domain Lead: ${ask.verdict.text}`] : []),
    ...ask.options.map((one, i) => `     ${i + 1}. ${one}${pick === i + 1 ? "  (the Domain Lead's pick)" : ""}`),
  ];
};

const told = async (decided: Decided, from?: string): Promise<string> =>
  (await TaskLane.tell(decided, from))
    ? `told ${decided.ask.from}`
    : `${decided.ask.from ?? "the conversation that asked"} isn't running, so it reads this in the history`;

const show = ({ slug, values }: Run): number => {
  const { file, entries, asks } = TaskLane.read({ given: slug, caller: caller() });
  if (values.json) {
    console.log(JSON.stringify({ ...file, entries, asks }, null, 2));
    return 0;
  }
  const open = asks.filter((one) => one.status !== "resolved");
  const decisions = entries.filter((one) => HistoryLines.of(one).isDecision);
  const shown = entries.filter((one) => one.kind !== "read");
  const where = [
    file.task.project ?? "inbox",
    file.task.state,
    ...(file.task.kind ? [file.task.kind] : []),
    ...(file.task.lead ? [`lead ${file.task.lead}`] : []),
  ].join(" · ");
  console.log(
    [
      `${file.title}  ${where}`,
      ...(file.description ? [file.description] : []),
      ...(open.length
        ? ["", "Waits on a decision", ...open.flatMap(askLines), `  sidecar task ${file.slug} decide <n|"words">`]
        : []),
      ...(decisions.length ? ["", "the user's decisions", ...decisions.map(lineOf)] : []),
      "",
      shown.length ? `History, newest first, ${shown.length} entries` : "No history yet.",
      ...shown.slice(-20).reverse().map(lineOf),
    ].join("\n"),
  );
  return 0;
};

const stateOf = (word = ""): TaskState => {
  const hit = TaskState.find((one) => one === word);
  if (!hit) throw new Refusal(`'${word}' is not a task state. One of: ${TaskState.join(", ")}`, 2);
  return hit;
};

const escalated = async (run: Run, kind: "escalation" | "hire"): Promise<number> => {
  const text = run.words.join(" ").trim();
  if (!text)
    throw new Refusal(
      kind === "hire" ? "hire needs who, why and the tier in quotes" : "escalate needs the question in quotes",
      2,
    );
  const { file, thread, decisions } = TaskLane.escalate({
    given: run.slug,
    caller: caller(),
    kind,
    text,
    options: optionsOf(run.values.options),
    ...(run.values.quote ? { quote: run.values.quote } : {}),
  });
  const notice = { title: file.title, subtitle: kind === "hire" ? "A hire needs you" : "Needs you", text };
  const raised = await TaskNotice.raise({ address: run.address, notice });
  const where =
    raised === "page"
      ? "the open sidecar notified the user"
      : `notified the user on the Mac, whose click opens Script Editor rather than ${file.slug} in the sidecar`;
  console.log(
    [
      `#${String(thread.n)} is on ${file.slug}, ${file.task.state}, and ${where}.`,
      ...(decisions.length ? ["the user already decided, on this task:", ...decisions.map(lineOf)] : []),
      `It settles with sidecar task ${file.slug} decide <n|"words">, and you hear the decision.`,
    ].join("\n"),
  );
  return 0;
};

const VERBS: Record<string, (run: Run) => Promise<number>> = {
  state: async ({ slug, words, values }) => {
    const file = TaskLane.state({
      given: slug,
      caller: caller(),
      state: stateOf(words[0]),
      ...(values.reason ? { reason: values.reason } : {}),
      ...(values.on ? { on: values.on } : {}),
    });
    console.log(`${file.slug} is ${file.task.state}`);
    return 0;
  },
  assign: async ({ slug, words }) => {
    const file = TaskLane.assign({ given: slug, caller: caller(), project: words[0] ?? "" });
    console.log(`${file.slug} is on ${file.task.project}, ${file.task.state}`);
    return 0;
  },
  rename: async ({ slug, words }) => {
    const file = TaskLane.rename({ given: slug, caller: caller(), title: words.join(" ") });
    console.log(`${file.slug} is titled ${file.title}`);
    return 0;
  },
  describe: async ({ slug, words, values }) => {
    const line = words.join(" ");
    if (!values.clear && !line.trim())
      throw new Refusal('describe needs one line in quotes: describe "<line>", or describe --clear', 2);
    const file = TaskLane.describe({ given: slug, caller: caller(), description: values.clear ? "" : line });
    console.log(file.description ? `${file.slug} reads: ${file.description}` : `${file.slug} has no description`);
    return 0;
  },
  kind: async ({ slug, words }) => {
    const kind = WorkstreamKind.find((one) => one === words[0]);
    if (!kind) throw new Refusal(`kind is ${WorkstreamKind.join(" or ")}`, 2);
    const file = TaskLane.setKind({ given: slug, caller: caller(), kind });
    console.log(`${file.slug} is ${file.task.kind ?? "temporary"}`);
    return 0;
  },
  escalate: (run) => escalated(run, "escalation"),
  hire: (run) => escalated(run, "hire"),
  judge: async ({ slug, words, values }) => {
    const pick = values.pick ? Number(values.pick) : undefined;
    const { file, decided } = TaskLane.judge({
      given: slug,
      caller: caller(),
      verdict: words.join(" "),
      ...(pick ? { pick } : {}),
      ...(values.thread ? { thread: values.thread } : {}),
      ...(values.settle ? { settle: true } : {}),
    });
    console.log(
      decided
        ? `settled as the Domain Lead's: ${decided.text}\n${file.slug} is ${file.task.state}, and ${await told(decided, caller().key)}`
        : `your verdict is on ${file.slug}, which still waits on the user`,
    );
    return 0;
  },
  decide: async ({ slug, words, values }) => {
    const decided = TaskLane.decide({
      given: slug,
      caller: caller(),
      answer: words.join(" "),
      ...(values.thread ? { thread: values.thread } : {}),
    });
    console.log(
      `settled: ${decided.text}\n${decided.file.slug} is ${decided.file.task.state}, and ${await told(decided)}`,
    );
    return 0;
  },
  done: async ({ slug }) => {
    const file = TaskLane.state({ given: slug, caller: caller(), state: "archived" });
    console.log(
      Workstreams.isArchived(file.task.state)
        ? `${file.slug} is archived`
        : `${file.slug} is finished, and waits on the user's mark`,
    );
    return 0;
  },
  post: ChannelVerbs.post,
  react: ChannelVerbs.react,
  channel: ChannelVerbs.channel,
  invite: ChannelVerbs.invite,
  uninvite: ChannelVerbs.uninvite,
};

// The mod pipes an Individual Contributor's turn, or what the user typed to it, on stdin, so no text ever passes through argv.
const heard = (kind: string): number => {
  if (kind !== "turn" && kind !== "message") throw new Refusal("--heard is turn or message", 2);
  const tasks = TaskLane.heard({ caller: caller(), kind, text: readFileSync(0, "utf8") });
  if (tasks.length) console.log(`in the history of ${tasks.map((one) => one.slug).join(", ")}`);
  return 0;
};

const created = (title: string, { description, permanent }: Values): number => {
  if (!title.trim()) throw new Refusal('new needs the task\'s title in quotes: sidecar task new "<title>"', 2);
  const kind = permanent ? "permanent" : "temporary";
  console.log(TaskLane.create({ title: title.trim(), description, kind, caller: caller() }).slug);
  return 0;
};

const run = async (argv: string[], address: string): Promise<number> => {
  const { positionals, values } = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });
  if (values.heard) return heard(values.heard);
  const [slug, verb, ...words] = positionals;
  if (!slug) {
    console.error(TASK_USAGE);
    return 2;
  }
  if (slug === "new") return created(positionals.slice(1).join(" "), values);
  const one = { slug, words, values, address };
  if (!verb) return show(one);
  const act = VERBS[verb];
  if (!act) throw new Refusal(`no task verb '${verb}'\n\n${TASK_USAGE}`, 2);
  return act(one);
};

export const TaskCommand = {
  run: (argv: string[], address: string): Promise<number> =>
    run(argv, address).catch((error: unknown) => {
      if (!(error instanceof Refusal)) throw error;
      console.error(error.message);
      return error.code;
    }),
};
