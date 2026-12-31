import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Answer } from "../../../shared/types/question.ts";
import type { LaneAsked, LaneDecided, LaneJudged, LaneWithdrawn } from "../../../shared/types/workstream/lane.ts";
import type { AskKind, AskThread, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { RelayCli } from "../conversation/reach/relay.ts";
import { Ask } from "./ask.ts";
import { TaskAsks, type Decided } from "./asks.ts";
import type { Caller } from "./caller.ts";
import { LaneCli, type OnTask } from "./cli.ts";
import { TaskHistory } from "./history.ts";

export interface EscalateAsked extends OnTask {
  kind: AskKind;
  text: string;
  options?: Answer[];
  quote?: string;
  thread?: string;
}

export interface WithdrawAsked extends OnTask {
  thread?: string;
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
  isAgain?: boolean;
}

interface Telling extends Pick<Climbing, "caller" | "file"> {
  text: string;
}

const wordsOf = ({ file: { slug }, isAgain, thread }: Omit<Climbing, "caller">): string => {
  const { kind, options, verdict } = thread.ask;
  const pick = verdict?.pick && options[verdict.pick - 1]?.label;
  const what = kind === "hire" ? "hire" : "question";
  return [
    `${isAgain ? `My ${what} on ${slug} is now` : `A ${what} on ${slug} is beyond me`}: "${Ask.questionOf(thread)}"`,
    ...(pick ? [`My pick: ${pick}`] : []),
    ...(verdict ? [`Why: ${verdict.text}`] : []),
    `Settle it, or bring it to ${SidecarConfig.user()}.`,
  ].join("\n");
};

const tellProject = async ({ caller: { key }, file: { slug, task }, text }: Telling): Promise<boolean> => {
  if (!key || !task.project) return false;
  const sent = await RelayCli.toProject({ project: task.project, me: key, text }).catch((error: unknown) =>
    console.error(`[task] no Project Lead heard of the question on ${slug}`, error),
  );
  return sent?.kind === "sent" && sent.said === "delivered";
};

// What a Domain Lead asked or judged went on to the Project Lead, who may have asked the user by now.
const isPassedOn = ({ caller, file, thread }: Climbing): boolean =>
  caller.who !== "PL" &&
  TaskHistory.read(file.slug).some(
    (one) => (one.kind === "ask" || one.kind === "judge") && one.thread === thread.id && one.who === "DL",
  );

const climb = async (asked: Climbing): Promise<boolean> =>
  isPassedOn(asked) && (await tellProject({ ...asked, text: wordsOf(asked) }));

const escalate = async ({
  kind: asked,
  text,
  options,
  quote,
  thread: n,
  ...rest
}: EscalateAsked): Promise<LaneAsked> => {
  const target = LaneCli.targetOf(rest);
  const { file, thread, decisions } = TaskAsks.escalate({
    ...target,
    kind: asked,
    text,
    ...filled({ options, quote, thread: n }),
  });
  return {
    file,
    n: String(thread.n),
    decisions,
    isPassedOn: await climb({ caller: target.caller, file, isAgain: !!n, thread }),
  };
};

const withdraw = async ({ thread: n, ...asked }: WithdrawAsked): Promise<LaneWithdrawn> => {
  const { caller, given } = LaneCli.targetOf(asked);
  const { file, thread } = TaskAsks.withdraw({ given, caller, ...filled({ thread: n }) });
  const text = `The question on ${file.slug} needs no answer anymore: "${Ask.questionOf(thread)}". Withdraw it where you asked ${SidecarConfig.user()}.`;
  if (isPassedOn({ caller, file, thread })) await tellProject({ caller, file, text });
  return { file, n: String(thread.n) };
};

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
  if (who === "YOU") throw new Refusal(`you are ${SidecarConfig.user()}, so decide without \`told\``, 2);
  if (!from) throw new Refusal("`told` is for an agent's conversation, which has a title", 2);
  if (answer.trim()) throw new Refusal("give their words once, in `told`", 2);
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

export const ClimbCli = { decide, escalate, judge, withdraw };
