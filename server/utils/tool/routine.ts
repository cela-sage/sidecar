import { Refusal } from "../../../lib/refusal.ts";
import { RoutineStart, type ComingUp, type RoutineAct, type RoutineView } from "../../../shared/types/routine.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { RoutineTool } from "../../../shared/utils/tool/index.ts";
import { When } from "../../../shared/utils/when.ts";
import { sessionOf } from "../conversation/list/index.ts";
import { Coming, Routines } from "../routine/index.ts";
import { type Caller, TaskCaller } from "../workstream/caller.ts";
import { ToolRuns } from "./bind.ts";

const KEEPERS = RoutineTool.acts.begin.seats;

type Started = Partial<Record<"at" | "date" | "event" | "of" | "on", unknown>>;

const startOf = ({ at, date, event, of, on }: Started): RoutineStart => {
  const read = RoutineStart.safeParse(filled({ at, date, event, of, on }));
  if (read.success) return read.data;
  throw new Refusal(
    `a time needs \`at\`, and anything else needs \`of\` with what it is about. ${ToolRuns.wrongOf(read.error)}`,
    2,
  );
};

const demandKeeper = (session: string): Caller => {
  const caller = TaskCaller.of(session);
  if (caller.who === "YOU" || KEEPERS.some((role) => role === caller.who)) return caller;
  throw new Refusal("you go home once your task is done, so ask your lead to do that", 2);
};

const ownOf = (session: string, id: string): RoutineView => {
  const { key } = demandKeeper(session);
  const routine = Routines.of(id);
  if (!key || Coming.viewOf(key)(routine)) return routine;
  throw new Refusal(`“${routine.title}” is another lead's, so ask them with your \`relay\` tool`, 2);
};

const nextOf = ({ isPaused, next }: RoutineView): string => {
  if (isPaused) return "paused";
  return next ? `next on ${When.full(next)}` : "waits for it to happen";
};

const attaching = (ids: string[]): string =>
  `Attach to your message, with every other id you show in the same \`ids\`: ${JSON.stringify({ kind: "coming", ids })}`;

const setUp = (routine: RoutineView): string =>
  `“${routine.title}” starts by itself: ${routine.when}, ${nextOf(routine)}. ${attaching([routine.id])}`;

const nameOf = (key: string): string => {
  const session = sessionOf(key);
  return session ? Seated.nameOf(session) : key;
};

const listed = ({ reminders, routines }: ComingUp): string => {
  const lines = [
    ...routines.map((one) => [one.id, nameOf(one.key), one.title, one.when, nextOf(one)]),
    ...reminders.map((one) => [one.id, nameOf(one.key), one.about, "a reminder", When.full(one.at)]),
  ];
  if (!lines.length) return "nothing is coming up";
  return [...lines.map((line) => line.join("  ")), attaching(lines.flatMap(([id]) => id ?? []))].join("\n");
};

const acting =
  (how: RoutineAct) =>
  (session: string, id: string): Promise<RoutineView> =>
    Routines.act(ownOf(session, id).id, how);

const pause = acting("pause");
const resume = acting("resume");
const run = acting("run");
const stop = acting("stop");

export const RoutineRuns = ToolRuns.bind(RoutineTool, {
  begin: async ({ about, project, title, ...start }, session) => {
    const caller = demandKeeper(session);
    if (!caller.key) throw new Refusal("an agent has to do it, so ask one to set it up", 2);
    const where = TaskCaller.projectOf({ caller, ...filled({ asked: project }) });
    return setUp(
      await Routines.begin({ about, key: caller.key, start: startOf(start), title, ...filled({ project: where }) }),
    );
  },
  list: (_, session) => {
    const { key } = TaskCaller.of(session);
    return listed(key ? Coming.seenBy(key) : Coming.all());
  },
  change: async ({ about, id, title, ...start }, session) => {
    ownOf(session, id);
    const isNewStart = Object.values(start).some(Boolean);
    return setUp(
      await Routines.change(id, { ...filled({ about, title }), ...(isNewStart ? { start: startOf(start) } : {}) }),
    );
  },
  pause: async ({ id }, session) => `“${(await pause(session, id)).title}” is paused.`,
  resume: async ({ id }, session) => {
    const routine = await resume(session, id);
    return `“${routine.title}” goes on, ${nextOf(routine)}.`;
  },
  run: async ({ id }, session) => `“${(await run(session, id)).title}” starts now, as a note to its agent.`,
  stop: async ({ id }, session) => `“${(await stop(session, id)).title}” is removed.`,
});
