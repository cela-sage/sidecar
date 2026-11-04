import { readFileSync } from "node:fs";
import z from "zod";
import type { LaneAsked, LaneDecided, LaneFiled, LaneJudged, LaneShown } from "../lib/sidecar/lane.ts";
import { Refusal } from "../lib/sidecar/refusal.ts";
import type { AskThread } from "../lib/sidecar/threads.ts";
import type { HistoryEntry } from "../shared/types/history.ts";
import { TaskState, WorkstreamKind, type TaskFile } from "../shared/types/task.ts";
import { HistoryLines } from "../shared/utils/history.ts";
import { Workstreams } from "../shared/utils/workstream.ts";
import { clock } from "./clock.ts";
import { ServerCall } from "./server-call.ts";
import type { Run, Values } from "./task.ts";
import { SidecarConfig } from "../lib/sidecar/config.ts";

interface Ask<T> {
  run: Run;
  verb: string;
  fields?: object;
  reply: z.ZodType<T>;
  isOnce?: boolean;
}

interface Heard {
  kind: string;
  address: string;
}

interface Created {
  title: string;
  values: Values;
  address: string;
}

const File = z.custom<TaskFile>();
const Filed = z.object({ file: File });
const Entries = z.custom<HistoryEntry[]>();
const Shown = z.object({ file: File, entries: Entries, asks: z.custom<AskThread[]>() });
const Asked = z.object({ file: File, n: z.string(), decisions: Entries, raised: z.enum(["page", "mac"]) });
const Decided = z.object({ file: File, text: z.string(), told: z.boolean(), asker: z.string().optional() });
const Judged = z.object({ file: File, settled: Decided.optional() });
const Slug = z.object({ slug: z.string() });
const Slugs = z.object({ slugs: z.array(z.string()) });

const pathOf = (verb: string): string => `/api/cli/lane/${verb}`;

const ask = <T>({ run: { slug, address }, verb, fields = {}, reply, isOnce = true }: Ask<T>): Promise<T> =>
  ServerCall.onTask({ slug, address, path: pathOf(verb), fields, reply, isOnce });

const filed = (run: Run, verb: string, fields: object): Promise<LaneFiled> => ask({ run, verb, fields, reply: Filed });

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
  const { ask: asked } = thread;
  const pick = asked.verdict?.pick;
  return [
    `  #${String(thread.n)} ${asked.kind}${asked.from ? ` from ${asked.from}` : ""}: ${String(thread.body)}`,
    ...(asked.verdict ? [`     the Domain Lead: ${asked.verdict.text}`] : []),
    ...asked.options.map((one, i) => `     ${i + 1}. ${one}${pick === i + 1 ? "  (the Domain Lead's pick)" : ""}`),
  ];
};

const toldOf = ({ told, asker }: LaneDecided): string =>
  told ? `told ${asker}` : `${asker ?? "the conversation that asked"} isn't running, so it reads this in the history`;

const printed = ({ file, entries, asks }: LaneShown): string => {
  const open = asks.filter((one) => one.status !== "resolved");
  const decisions = entries.filter((one) => HistoryLines.of(one).isDecision);
  const shown = entries.filter((one) => one.kind !== "read");
  const where = [
    file.task.project ?? "inbox",
    file.task.state,
    ...(file.task.kind ? [file.task.kind] : []),
    ...(file.task.lead ? [`lead ${file.task.lead}`] : []),
  ].join(" · ");
  return [
    `${file.title}  ${where}`,
    ...(file.description ? [file.description] : []),
    ...(open.length
      ? ["", "Waits on a decision", ...open.flatMap(askLines), `  sidecar task ${file.slug} decide <n|"words">`]
      : []),
    ...(decisions.length ? ["", `${SidecarConfig.userAtStart()}'s decisions`, ...decisions.map(lineOf)] : []),
    "",
    shown.length ? `History, newest first, ${shown.length} entries` : "No history yet.",
    ...shown.slice(-20).reverse().map(lineOf),
  ].join("\n");
};

const show = async (run: Run): Promise<number> => {
  const reply = await ask({ run, verb: "show", reply: Shown, isOnce: false });
  const { file, entries, asks } = reply;
  console.log(run.values.json ? JSON.stringify({ ...file, entries, asks }, null, 2) : printed(reply));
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
  const fields = {
    kind,
    text,
    options: optionsOf(run.values.options),
    ...(run.values.quote ? { quote: run.values.quote } : {}),
  };
  const { file, n, decisions, raised }: LaneAsked = await ask({ run, verb: "escalate", fields, reply: Asked });
  const where =
    raised === "page"
      ? `the open sidecar notified ${SidecarConfig.user()}`
      : `notified ${SidecarConfig.user()} on the Mac, whose click opens Script Editor rather than ${file.slug} in the sidecar`;
  console.log(
    [
      `#${n} is on ${file.slug}, ${file.task.state}, and ${where}.`,
      ...(decisions.length ? [`${SidecarConfig.userAtStart()} already decided, on this task:`, ...decisions.map(lineOf)] : []),
      `It settles with sidecar task ${file.slug} decide <n|"words">, and you hear the decision.`,
    ].join("\n"),
  );
  return 0;
};

const VERBS: Record<string, (run: Run) => Promise<number>> = {
  state: async (run) => {
    const { reason, on } = run.values;
    const fields = { state: stateOf(run.words[0]), ...(reason ? { reason } : {}), ...(on ? { on } : {}) };
    const { file } = await filed(run, "state", fields);
    console.log(`${file.slug} is ${file.task.state}`);
    return 0;
  },
  assign: async (run) => {
    const { file } = await filed(run, "assign", { project: run.words[0] ?? "" });
    console.log(`${file.slug} is on ${file.task.project}, ${file.task.state}`);
    return 0;
  },
  rename: async (run) => {
    const { file } = await filed(run, "rename", { title: run.words.join(" ") });
    console.log(`${file.slug} is titled ${file.title}`);
    return 0;
  },
  describe: async (run) => {
    const line = run.words.join(" ");
    if (!run.values.clear && !line.trim())
      throw new Refusal('describe needs one line in quotes: describe "<line>", or describe --clear', 2);
    const { file } = await filed(run, "describe", { description: run.values.clear ? "" : line });
    console.log(file.description ? `${file.slug} reads: ${file.description}` : `${file.slug} has no description`);
    return 0;
  },
  kind: async (run) => {
    const kind = WorkstreamKind.find((one) => one === run.words[0]);
    if (!kind) throw new Refusal(`kind is ${WorkstreamKind.join(" or ")}`, 2);
    const { file } = await filed(run, "kind", { kind });
    console.log(`${file.slug} is ${file.task.kind ?? "temporary"}`);
    return 0;
  },
  escalate: (run) => escalated(run, "escalation"),
  hire: (run) => escalated(run, "hire"),
  judge: async (run) => {
    const { pick, thread, settle } = run.values;
    const fields = {
      verdict: run.words.join(" "),
      ...(Number(pick) ? { pick: Number(pick) } : {}),
      ...(thread ? { thread } : {}),
      ...(settle ? { settle: true } : {}),
    };
    const { file, settled }: LaneJudged = await ask({ run, verb: "judge", fields, reply: Judged });
    console.log(
      settled
        ? `settled as the Domain Lead's: ${settled.text}\n${file.slug} is ${file.task.state}, and ${toldOf(settled)}`
        : `your verdict is on ${file.slug}, which still waits on ${SidecarConfig.user()}`,
    );
    return 0;
  },
  decide: async (run) => {
    const { thread, told } = run.values;
    const fields = {
      answer: run.words.join(" "),
      ...(thread ? { thread } : {}),
      ...(told ? { told } : {}),
      ...(process.env.SIDECAR_TYPED ? { typed: true } : {}),
    };
    const decided: LaneDecided = await ask({ run, verb: "decide", fields, reply: Decided });
    console.log(
      `${told ? `settled on ${SidecarConfig.user()}'s word` : "settled"}: ${decided.text}\n${decided.file.slug} is ${decided.file.task.state}, and ${toldOf(decided)}`,
    );
    return 0;
  },
  done: async (run) => {
    const { file } = await filed(run, "state", { state: "archived" });
    console.log(
      Workstreams.isArchived(file.task.state)
        ? `${file.slug} is archived`
        : `${file.slug} is finished, and waits on ${SidecarConfig.user()}'s mark`,
    );
    return 0;
  },
};

// The mod pipes an Individual Contributor's turn, or what the user typed to it, on stdin, so no text ever passes through argv.
const heard = async ({ kind, address }: Heard): Promise<number> => {
  if (kind !== "turn" && kind !== "message") throw new Refusal("--heard is turn or message", 2);
  const body = { session: ServerCall.sessionOf(), kind, text: readFileSync(0, "utf8") };
  const { slugs } = await ServerCall.post({ address, path: pathOf("heard"), body, reply: Slugs, isOnce: true });
  if (slugs.length) console.log(`in the history of ${slugs.join(", ")}`);
  return 0;
};

const created = async ({ title, values: { description, permanent }, address }: Created): Promise<number> => {
  if (!title.trim()) throw new Refusal('new needs the task\'s title in quotes: sidecar task new "<title>"', 2);
  const body = {
    session: ServerCall.sessionOf(),
    title: title.trim(),
    kind: permanent ? "permanent" : "temporary",
    ...(description ? { description } : {}),
  };
  const { slug } = await ServerCall.post({ address, path: pathOf("new"), body, reply: Slug, isOnce: true });
  console.log(slug);
  return 0;
};

export const LaneVerbs = { created, heard, show, verbs: VERBS };
