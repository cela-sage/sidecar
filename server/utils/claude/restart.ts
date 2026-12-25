import { Env } from "../../../lib/env.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ClaudeState } from "../../../shared/types/claude.ts";
import type { LiveSession, PresenceChange } from "../../../shared/types/conversation/status.ts";
import { CLAUDE_GONE } from "../../../shared/utils/claude.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Presences } from "../conversation/list/presence.ts";
import { entryOf } from "../conversation/list/registry.ts";
import { Lifecycle } from "../conversation/process/lifecycle.ts";
import { ClaudeBook } from "./book.ts";
import { ClaudeStates } from "./state.ts";
import { ClaudeUpdate } from "./update.ts";

const STOPPING_MS = 10 * 60_000;

const tried = new Map<string, string>();
const going = new Set<string>();
let sweeping = false;

const now = async (key: string): Promise<PresenceChange> => {
  if (Presences.ofKey(key) !== "online") throw new Refusal("already asleep");
  going.add(key);
  try {
    ClaudeBook.left(key, ClaudeUpdate.installedVersion() ?? "");
    await Lifecycle.stopped(key);
    const back = await Lifecycle.resume(key);
    ClaudeBook.back(key);
    return back;
  } finally {
    going.delete(key);
  }
};

const wake = async (key: string): Promise<void> => {
  console.info(`[claude] waking ${key}, which was stopped only to restart`);
  await Lifecycle.resume(key).catch((error: unknown) => console.error(`[claude] could not wake ${key} again`, error));
  ClaudeBook.back(key);
};

// A server that ends in the middle of a restart leaves an agent asleep, and so does a stop that takes longer than it was given.
const owed = async (): Promise<void> => {
  for (const { key, at, value: version } of ClaudeBook.away()) {
    if (going.has(key)) continue;
    if (Presences.ofKey(key) === "offline") await wake(key);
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
  }
  if (ClaudeStates.read().restarting) ClaudeStates.change({ restarting: undefined });
};

// Claude Code moves most idle agents to a new version by itself within a minute, so only who is left after that is told of.
const count = (): void => {
  const { behind = 0, installed } = ClaudeStates.read();
  const isSettled = Date.now() - (installed?.installedAt ?? 0) > Env.claude.settleMs;
  const now = isSettled ? liveSessions({ scope: "live" }).filter(({ restartsOn }) => restartsOn).length : 0;
  if (now !== behind) ClaudeStates.change({ behind: now });
};

const sweep = async (): Promise<void> => {
  if (sweeping) return;
  sweeping = true;
  try {
    await ClaudeUpdate.notice();
    ClaudeUpdate.prove();
    await owed();
    const { agreed } = ClaudeStates.read();
    if (agreed) await restartOn(agreed);
    count();
  } finally {
    sweeping = false;
  }
};

/** Restarts whoever is idle now, and lets the sweep take each of the others once it is. */
const everyone = (): ClaudeState => {
  const version = ClaudeUpdate.installedVersion();
  if (!version) throw new Refusal(CLAUDE_GONE);
  ClaudeBook.agree(version);
  tried.clear();
  const state = ClaudeStates.change({ agreed: version });
  sweep().catch((error: unknown) => console.error("[claude] could not restart everyone", error));
  return state;
};

export const ClaudeRestarts = { everyone, now, sweep };
