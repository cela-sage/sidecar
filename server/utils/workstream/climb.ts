import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { LaneAsked, LaneDecided, LaneJudged } from "../../../shared/types/workstream/lane.ts";
import type { AskKind, AskThread, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { RelayCli } from "../conversation/reach/relay.ts";
import { Ask } from "./ask.ts";
import { TaskAsks, type Decided } from "./asks.ts";
import type { Caller } from "./caller.ts";
import { LaneCli, type OnTask } from "./cli.ts";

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
  told?: string;
}

interface Climbing {
  caller: Caller;
  file: TaskFile;
  thread: AskThread;
}

const wordsOf = ({ file: { slug }, thread }: Omit<Climbing, "caller">): string => {
  const { kind, options, verdict } = thread.ask;
  const pick = verdict?.pick && options[verdict.pick - 1];
  return [
    `${kind === "hire" ? "A hire" : "A question"} on ${slug} is beyond me: "${Ask.questionOf(thread)}"`,
    ...(pick ? [`My pick: ${pick}`] : []),
    ...(verdict ? [`Why: ${verdict.text}`] : []),
    `Settle it, or bring it to ${SidecarConfig.user()}.`,
  ].join("\n");
};

/** Hands what a Domain Lead can't settle to its Project Lead, and says whether it got there. */
const climb = async ({ caller, file, thread }: Climbing): Promise<boolean> => {
  const { project } = file.task;
  if (caller.who !== "DL" || !caller.key || !project) return false;
  const sent = await RelayCli.toProject({ project, me: caller.key, text: wordsOf({ file, thread }) }).catch(
    (error: unknown) => console.error(`[task] no Project Lead heard the question on ${file.slug}`, error),
  );
  return sent?.kind === "sent" && sent.said === "delivered";
};

const escalate = async ({ kind: asked, text, options, quote, ...rest }: EscalateAsked): Promise<LaneAsked> => {
  const target = LaneCli.targetOf(rest);
  const { file, thread, decisions } = TaskAsks.escalate({
    ...target,
    kind: asked,
    text,
    options,
    ...filled({ quote }),
  });
  return {
    file,
    n: String(thread.n),
    decisions,
    isPassedOn: await climb({ caller: target.caller, file, thread }),
  };
};

// Only the user decides, from a terminal or through an agent they told, so the answer reaches the asker as theirs with no author line.
const HIS = { isHis: true } as const;

const settledOf = async (decided: Decided, sender: Parameters<typeof TaskAsks.tell>[1]): Promise<LaneDecided> => ({
  file: decided.file,
  text: decided.text,
  told: await TaskAsks.tell(decided, sender),
  ...filled({ asker: decided.ask.from }),
});

const judge = async ({ verdict, pick, thread: n, settle, ...asked }: JudgeAsked): Promise<LaneJudged> => {
  const target = LaneCli.targetOf(asked);
  const { file, thread, decided } = TaskAsks.judge({
    ...target,
    verdict,
    ...filled({ pick, thread: n, settle }),
  });
  if (decided) return { file, settled: await settledOf(decided, { from: target.caller.key }) };
  return { file, isPassedOn: await climb({ caller: target.caller, file, thread }) };
};

// An agent that was told the user's answer files their words under its own name, so the record never reads as them typing.
const toldBy = ({ who, from, key }: Caller, answer: string): string => {
  if (who === "YOU") throw new Refusal(`you are ${SidecarConfig.user()}, so decide without --told`, 2);
  if (!from) throw new Refusal("--told is for an agent's conversation, which has a title", 2);
  if (answer.trim()) throw new Refusal('give their words once, as decide --told "<their words>"', 2);
  return (key && Faces.all().get(key)?.name) || "An agent";
};

const decide = async ({ answer, thread, told, ...asked }: DecideAsked): Promise<LaneDecided> => {
  const { given, caller } = LaneCli.targetOf(asked);
  const more = thread ? { thread } : {};
  if (told) {
    const recordedBy = toldBy(caller, answer);
    return settledOf(TaskAsks.decide({ given, caller, answer: told, recordedBy, ...more }), HIS);
  }
  return settledOf(TaskAsks.decide({ given, caller, answer, ...more }), HIS);
};

/** A question on its way up, as the CLI asks it, judges it and settles it. */
export const ClimbCli = { decide, escalate, judge };
