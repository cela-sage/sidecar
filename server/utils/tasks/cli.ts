import z from "zod";
import type {
  LaneAsked,
  LaneCreated,
  LaneDecided,
  LaneFiled,
  LaneHeard,
  LaneJudged,
  LaneShown,
} from "../../../lib/sidecar/lane.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { AskKind, TaskState, WorkstreamKind } from "../../../shared/types/task.ts";
import { Faces } from "../sessions/faces.ts";
import { TaskCaller, type Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";
import { TaskLane, type Decided } from "./lane.ts";
import { TaskNotice } from "./notice.ts";

const Asked = z.object({ session: z.string() });
const OnTask = Asked.extend({ given: z.string().min(1) });

export type Asked = z.infer<typeof Asked>;
export type OnTask = z.infer<typeof OnTask>;

export interface StateAsked extends OnTask {
  state: TaskState;
  reason?: string;
  on?: string;
}

export interface EscalateAsked extends OnTask {
  kind: AskKind;
  text: string;
  options: string[];
  quote?: string;
}

export interface JudgeAsked extends OnTask {
  verdict: string;
  pick?: number;
  thread?: string;
  settle?: boolean;
}

export interface DecideAsked extends OnTask {
  answer: string;
  thread?: string;
  typed?: boolean;
  told?: string;
}

export interface CreateAsked extends Asked {
  title: string;
  description?: string;
  kind: WorkstreamKind;
}

export interface HeardAsked extends Asked {
  kind: "turn" | "message";
  text: string;
}

interface Target {
  given: string;
  caller: Caller;
}

const targetOf = ({ given, session }: OnTask): Target => ({
  given: TaskFiles.open(given, session || undefined).slug,
  caller: TaskCaller.of(session),
});

const show = async (asked: OnTask): Promise<LaneShown> => TaskLane.read(targetOf(asked));

const state = async ({ state: asked, reason, on, ...rest }: StateAsked): Promise<LaneFiled> => ({
  file: TaskLane.state({
    ...targetOf(rest),
    state: asked,
    ...(reason ? { reason } : {}),
    ...(on ? { on } : {}),
  }),
});

const assign = async ({ project, ...asked }: OnTask & { project: string }): Promise<LaneFiled> => ({
  file: TaskLane.assign({ ...targetOf(asked), project }),
});

const rename = async ({ title, ...asked }: OnTask & { title: string }): Promise<LaneFiled> => ({
  file: TaskLane.rename({ ...targetOf(asked), title }),
});

const describe = async ({ description, ...asked }: OnTask & { description: string }): Promise<LaneFiled> => ({
  file: TaskLane.describe({ ...targetOf(asked), description }),
});

const kind = async ({ kind: asked, ...rest }: OnTask & { kind: WorkstreamKind }): Promise<LaneFiled> => ({
  file: TaskLane.setKind({ ...targetOf(rest), kind: asked }),
});

const escalate = async ({ kind: asked, text, options, quote, ...rest }: EscalateAsked): Promise<LaneAsked> => {
  const { file, thread, decisions } = TaskLane.escalate({
    ...targetOf(rest),
    kind: asked,
    text,
    options,
    ...(quote ? { quote } : {}),
  });
  const notice = { title: file.title, subtitle: asked === "hire" ? "A hire needs you" : "Needs you", text };
  return { file, n: String(thread.n), decisions, raised: TaskNotice.raise(notice) };
};

const settledOf = async (decided: Decided, from?: string): Promise<LaneDecided> => ({
  file: decided.file,
  text: decided.text,
  told: await TaskLane.tell(decided, from ? { from } : {}),
  ...(decided.ask.from ? { asker: decided.ask.from } : {}),
});

const judge = async ({ verdict, pick, thread, settle, ...asked }: JudgeAsked): Promise<LaneJudged> => {
  const target = targetOf(asked);
  const { file, decided } = TaskLane.judge({
    ...target,
    verdict,
    ...(pick ? { pick } : {}),
    ...(thread ? { thread } : {}),
    ...(settle ? { settle } : {}),
  });
  return { file, ...(decided ? { settled: await settledOf(decided, target.caller.key) } : {}) };
};

// An agent that was told the user's answer files their words under its own name, so the record never reads as them typing.
const toldBy = ({ who, from, key }: Caller, answer: string): string => {
  if (who === "YOU") throw new Refusal(`you are ${SidecarConfig.user()}, so decide without --told`, 2);
  if (!from) throw new Refusal("--told is for an agent's conversation, which has a title", 2);
  if (answer.trim()) throw new Refusal('give their words once, as decide --told "<their words>"', 2);
  return (key && Faces.all().get(key)?.name) || "An agent";
};

// The user typed /sidecar at this prompt, so the conversation it ran in does not make the decision the agent's.
const decide = async ({ answer, thread, typed, told, ...asked }: DecideAsked): Promise<LaneDecided> => {
  const { given, caller } = targetOf(asked);
  const more = thread ? { thread } : {};
  if (told) {
    const recordedBy = toldBy(typed ? { ...caller, who: "YOU" } : caller, answer);
    return settledOf(TaskLane.decide({ given, caller, answer: told, recordedBy, ...more }));
  }
  const decider: Caller = typed ? { ...caller, who: "YOU" } : caller;
  return settledOf(TaskLane.decide({ given, caller: decider, answer, ...more }));
};

const create = async ({ title, description, kind: asked, session }: CreateAsked): Promise<LaneCreated> => ({
  slug: TaskLane.create({
    title,
    kind: asked,
    caller: TaskCaller.of(session),
    ...(description ? { description } : {}),
  }).slug,
});

const heard = async ({ kind: asked, text, session }: HeardAsked): Promise<LaneHeard> => ({
  slugs: TaskLane.heard({ caller: TaskCaller.of(session), kind: asked, text }).map((one) => one.slug),
});

export const LaneCli = {
  Asked,
  OnTask,
  assign,
  create,
  decide,
  describe,
  escalate,
  heard,
  judge,
  kind,
  rename,
  show,
  state,
};
