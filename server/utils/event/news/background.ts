import { isEqual, omit } from "es-toolkit";
import type { LiveWorkflow, RunAgent, TaskRow } from "../../../../shared/types/conversation/background.ts";
import type { RunningRow } from "../../../../shared/types/conversation/turn/state.ts";
import { Env } from "../../../../lib/env.ts";
import { Pace } from "../../../../lib/pace.ts";
import * as Events from "../../../db/events.ts";
import { EventSweep } from "../sweep.ts";
import { jobs } from "../../conversation/list/jobs.ts";
import { folderSlug } from "../../conversation/list/paths.ts";
import { LiveTurns } from "../../conversation/turn/live.ts";
import { TurnStates } from "../../conversation/turn/state.ts";
import { Background } from "../../conversation/process/background.ts";
import { EndedShells } from "../../conversation/process/ended-shell.ts";
import { cwdOf } from "../../file/tree.ts";

interface ShownFlow extends Omit<LiveWorkflow, "ms" | "phases"> {
  phases: { agents: Omit<RunAgent, "ms">[]; title: string }[];
}

interface Shown {
  flows: ShownFlow[];
  running: RunningRow[];
  tasks: Omit<TaskRow, "ms">[];
}

const NAMED_EVERY_MS = 500;
const NAMED_WITHIN_MS = 10_000;

const told = new Map<string, Shown>();
const stirred = new Set<string>();
const naming = Pace.shared<boolean>();

// How long each has run grows all the time, and the window counts that by itself.
const shownFlow = ({ phases, ...flow }: LiveWorkflow): ShownFlow => ({
  ...omit(flow, ["ms"]),
  phases: phases.map(({ agents, title }) => ({ agents: agents.map((one) => omit(one, ["ms"])), title })),
});

const shownOf = (key: string): Shown => ({
  flows: Background.flowsOf(key).map(shownFlow),
  running: Background.runningOf(key),
  tasks: Background.tasksOf(key).map((row) => omit(row, ["ms"])),
});

const isNamed = (key: string): boolean => {
  const { running, tasks } = shownOf(key);
  return running.every(({ id, kind }) => kind !== "shell" || tasks.some((task) => task.id === id));
};

// The job says a command runs a moment before the transcript says which one, and a command with no name is not listed.
const awaitName = async (key: string): Promise<void> => {
  const until = (): Promise<boolean> =>
    Pace.until(() => isNamed(key), { every: NAMED_EVERY_MS, within: NAMED_WITHIN_MS });
  if (!isNamed(key) && (await naming(key, until))) stir(key);
};

const hasMoved = async (key: string): Promise<boolean> => {
  await EndedShells.settled(key);
  const now = shownOf(key);
  if (isEqual(told.get(key), now)) return false;
  told.set(key, now);
  void awaitName(key);
  return true;
};

const tell = async (): Promise<void> => {
  const awake = jobs().flatMap(({ key, pid }) => (pid ? [key] : []));
  const asked = stirred.size ? [...stirred] : awake;
  stirred.clear();
  const moved = await Promise.all(asked.map(hasMoved));
  const keys = asked.filter((_, at) => moved[at]);
  if (!keys.length) return;
  for (const key of keys) TurnStates.stir(key);
  Events.publish({ topic: "background.changed", data: { keys } });
};

const sweep = EventSweep.of({
  topics: ["session.moved"],
  run: tell,
  failure: "[tasks] could not look at what runs in the background",
  isReadOnly: true,
});

const stir = (key: string): void => {
  stirred.add(key);
  sweep.soon();
};

const ran = Pace.spaced({ apartMs: Env.news.transcriptMs, settleMs: Env.news.settleMs }, (slug) => {
  const keys = LiveTurns.watched().filter((key) => folderSlug(cwdOf(key) ?? "") === slug);
  if (keys.length) Events.publish({ topic: "background.changed", data: { keys } });
});

/** Looks at what a conversation runs in the background whenever its job was written, and tells when that moved. */
export const BackgroundNews = {
  /** A workflow of this project left its run, which every conversation there lists. */
  ran: ran.soon,
  stir,
  sweep,
};
