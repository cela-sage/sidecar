import { existsSync } from "node:fs";
import { Log, LogCode } from "../../../lib/log/index.ts";
import type { LeftoverFact } from "../../../shared/types/log.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Presences } from "../conversation/list/presence.ts";
import { Background } from "../conversation/process/background.ts";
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

const scripts = (): LeftoverFact[] => {
  const presence = Presences.snapshot();
  return [...Seating.all().keys()].flatMap((key) => {
    if (presence(key) === "online" || !hasJob(key)) return [];
    const count = Background.tasksOf(key).filter(({ isRunning }) => isRunning).length;
    return count ? [{ kind: "leftover", what: "script", key, count } satisfies LeftoverFact] : [];
  });
};

/** Notes what is still there two passes in a row, since a cleanup may be on its way, and once a day while it stays. */
const sweep = (): void => {
  const day = new Date().toISOString().slice(0, 10);
  const now = new Map([...worktrees(), ...conversations(), ...scripts()].map((one) => [JSON.stringify(one), one]));
  for (const [what, fact] of now) {
    if (!seen.has(what) || told.has(`${day} ${what}`)) continue;
    told.add(`${day} ${what}`);
    Log.note(fact);
  }
  told = new Set([...told].filter((one) => one.startsWith(day)));
  seen = new Set(now.keys());
};

export const LeftoverLog = { sweep };
