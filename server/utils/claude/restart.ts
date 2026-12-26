import { isEqual } from "es-toolkit";
import { Env } from "../../../lib/env.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ClaudeState } from "../../../shared/types/claude.ts";
import type { LiveSession, Presence, PresenceChange } from "../../../shared/types/conversation/status.ts";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { hasJob } from "../conversation/list/jobs.ts";
import { Presences } from "../conversation/list/presence.ts";
import { entryOf } from "../conversation/list/registry.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { EventSweep } from "../event/index.ts";
import { ClaudeBook } from "./book.ts";
import { ClaudeStates } from "./state.ts";
import { ClaudeUpdate } from "./update.ts";

const STOPPING_MS = 10 * 60_000;

interface Failed {
  version: string;
  presence: Presence;
}

const tried = new Map<string, string>();
const failed = new Map<string, Failed>();

const now = async (key: string): Promise<PresenceChange> => {
  if (Presences.ofKey(key) !== "online") throw new Refusal("already asleep");
  return ClaudeBook.during({ key, version: ClaudeUpdate.installedVersion() ?? "" }, async () => {
    await Lifecycle.stopped(key);
    return Lifecycle.resume(key);
  });
};

/** Notes how a restart ended, by what the agent runs on now and not by what the restart said. */
const judge = (key: string, version: string): void => {
  if (entryOf(key)?.version === version) failed.delete(key);
  else failed.set(key, { version, presence: Presences.ofKey(key) });
};

const wake = async (key: string, version: string): Promise<void> => {
  console.info(`[claude] waking ${key}, which was stopped only to restart`);
  await Lifecycle.resume(key).catch((error: unknown) => console.error(`[claude] could not wake ${key} again`, error));
  ClaudeBook.back(key);
  judge(key, version);
};

// A server that ends in the middle of a restart leaves an agent asleep, and so does a stop that takes longer than it was given.
const owed = async (): Promise<void> => {
  for (const { key, at, value: version } of ClaudeBook.away()) {
    if (ClaudeBook.isGoing(key)) continue;
    if (Presences.ofKey(key) === "offline") await wake(key, version);
    else if (entryOf(key)?.version === version || Date.now() - at > STOPPING_MS) ClaudeBook.back(key);
  }
};

// A restart that lands on the old binary again would loop, so each conversation is tried once per version.
const due = (version: string): LiveSession[] =>
  liveSessions({ scope: "live" }).filter(
    (session) => session.restartsOn === version && tried.get(session.key) !== version && isIdle(session),
  );

const restartOn = async (version: string): Promise<void> => {
  for (let left = due(version); left[0]; left = due(version)) {
    const [{ key }] = left;
    ClaudeStates.change({ restarting: left.length });
    tried.set(key, version);
    console.info(`[claude] restarting ${key} on ${version}`);
    await now(key).catch((error: unknown) => console.error(`[claude] could not restart ${key} on ${version}`, error));
    judge(key, version);
  }
  if (ClaudeStates.read().restarting) ClaudeStates.change({ restarting: undefined });
};

// One put to sleep or woken since then runs the new version at its next start, so only one that is as it was left is told of.
const stillFailed = (installed?: string): string[] =>
  [...failed].flatMap(([key, { presence, version }]) => {
    const isLeft = version === installed && Presences.ofKey(key) === presence && entryOf(key)?.version !== version;
    return isLeft && hasJob(key) && !ClaudeBook.isAway(key) ? [key] : [];
  });

// Claude Code moves most idle agents to a new version by itself within a minute, so only who is left after that is told of.
const count = (): void => {
  const { behind = 0, failed: told = [], installed } = ClaudeStates.read();
  const isSettled = Date.now() - (installed?.installedAt ?? 0) > Env.claude.settleMs;
  const now = isSettled ? liveSessions({ scope: "live" }).filter(({ restartsOn }) => restartsOn).length : 0;
  const left = stillFailed(installed?.version);
  if (now !== behind || !isEqual(left, told)) ClaudeStates.change({ behind: now, failed: left });
};

const restartDue = async (): Promise<void> => {
  await ClaudeUpdate.notice();
  ClaudeUpdate.prove();
  await owed();
  const { agreed } = ClaudeStates.read();
  if (agreed) await restartOn(agreed);
  count();
};

const sweep = EventSweep.of({
  topics: ["conversation.changed"],
  run: restartDue,
  failure: "[claude] could not sweep for restarts",
});

/** Restarts whoever is idle now, wakes whoever did not come back, and lets the sweep take each of the others once it is idle. */
const everyone = (): ClaudeState => {
  const version = ClaudeUpdate.installedVersion();
  if (!version) throw new Refusal(CLAUDE_GONE);
  ClaudeBook.agree(version);
  for (const [key, { presence }] of failed) if (presence === "offline") ClaudeBook.left({ key, version });
  tried.clear();
  failed.clear();
  const state = ClaudeStates.change({ agreed: version, failed: undefined });
  void sweep.now();
  return state;
};

export const ClaudeRestarts = { everyone, now, sweep };
