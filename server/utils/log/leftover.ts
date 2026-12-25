import { existsSync } from "node:fs";
import { Log, LogCode } from "../../../lib/log/index.ts";
import type { LeftoverFact } from "../../../shared/types/log.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Presences } from "../conversation/list/presence.ts";
import { Background } from "../conversation/process/background.ts";
import { TaskOutputFile } from "../conversation/process/task-output.ts";
import { HelperStore } from "../helper/store.ts";
import { Seating } from "../team/seating.ts";
import { WorktreeBook } from "../worktree/book.ts";

let seen = new Set<string>();
let told = new Set<string>();

const worktrees = (): LeftoverFact[] =>
  WorktreeBook.all()
    .filter(({ path, phase }) => phase === "left" && existsSync(path))
    .map(({ keys, path }) => ({
      kind: "leftover",
      what: "worktree",
      folder: LogCode.of(path),
      ...(keys.at(-1) ? { key: keys.at(-1) } : {}),
    }));

const conversations = (): LeftoverFact[] =>
  HelperStore.all().flatMap((helper) =>
    HelperJob.goneOf(helper)
      .filter((key) => Seating.of(key))
      .map((key) => ({ kind: "leftover", what: "conversation", key }) satisfies LeftoverFact),
  );

const scripts = async (): Promise<LeftoverFact[]> => {
  const presence = Presences.snapshot();
  const asleep = [...Seating.all().keys()].filter((key) => presence(key) !== "online" && hasJob(key));
  const left: LeftoverFact[] = [];
  for (const key of asleep) {
    const open = Background.tasksOf(key).filter(({ isRunning }) => isRunning);
    const held = await Promise.all(open.map(({ id }) => TaskOutputFile.isHeld(key, id)));
    const count = held.filter(Boolean).length;
    if (count) left.push({ kind: "leftover", what: "script", key, count });
  }
  return left;
};

/** Notes what is still there two passes in a row, since a cleanup may be on its way, and once a day while it stays. */
const sweep = async (): Promise<void> => {
  const day = new Date().toISOString().slice(0, 10);
  const now = new Map(
    [...worktrees(), ...conversations(), ...(await scripts())].map((one) => [JSON.stringify(one), one]),
  );
  for (const [what, fact] of now) {
    if (!seen.has(what) || told.has(`${day} ${what}`)) continue;
    told.add(`${day} ${what}`);
    Log.note(fact);
  }
  told = new Set([...told].filter((one) => one.startsWith(day)));
  seen = new Set(now.keys());
};

export const LeftoverLog = { sweep };
