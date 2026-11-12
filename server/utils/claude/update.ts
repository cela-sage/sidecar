import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import * as Events from "../../db/events.ts";
import type { ClaudePending, ClaudeState } from "../../../shared/types/claude.ts";
import { ClaudeVersion } from "../../../shared/utils/claude-version.ts";
import { Host } from "../../../lib/host/index.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { SessionCommands } from "../sessions/commands.ts";
import { keyOf } from "../sessions/paths.ts";
import { liveEntries } from "../sessions/registry.ts";
import { ClaudeInstalls } from "./install.ts";
import { ClaudeProven } from "./proven.ts";

const UPDATE_MS = 10 * 60_000;
const KEPT_LINES = 200;

let state: ClaudeState = { isUpdating: false, output: [], isNew: false };
const foundAt = new Map<string, number>();

const change = (next: Partial<ClaudeState>): void => {
  const before = ClaudeVersion.pending(state);
  state = { ...state, ...next };
  Events.publish({ topic: "claude.changed", key: "", data: state });
  if (ClaudeVersion.pending(state) !== before) Events.publish({ topic: "notices.changed", key: "", data: {} });
};

const check = async (): Promise<ClaudeState> => {
  const [installed, latest] = await Promise.all([
    ClaudeInstalls.installed(),
    ClaudeInstalls.latest().catch((error: unknown) => {
      console.error("[claude] could not ask the registry for the newest version", error);
    }),
  ]);
  const next = { installed: installed ?? state.installed, latest: latest ?? state.latest };
  const isNew = !!next.installed && !ClaudeProven.has(next.installed.version);
  const checkedAt = Date.now();
  const isSame =
    next.installed?.version === state.installed?.version &&
    next.installed?.installedAt === state.installed?.installedAt &&
    next.latest === state.latest &&
    isNew === state.isNew;
  if (isSame) state = { ...state, checkedAt };
  else change({ ...next, isNew, checkedAt });
  return state;
};

const update = async (): Promise<void> => {
  const was = state.installed?.version;
  const said: string[] = [];
  const hear = (line: string): void => {
    if (!line.trim()) return;
    said.push(line);
    change({ output: said.slice(-KEPT_LINES) });
  };
  const child = spawn(Host.binary(), ["update"], {
    env: Host.env(),
    stdio: ["ignore", "pipe", "pipe"],
    timeout: UPDATE_MS,
  });
  const drained = [child.stdout, child.stderr].map((input) => {
    const lines = createInterface({ input }).on("line", hear);
    return once(lines, "close");
  });
  const code = new Promise<number | string>((resolve) => {
    child.once("error", (error) => resolve(error.message));
    child.once("close", (exit) => resolve(exit ?? "a signal"));
  });
  const ended = await code;
  await Promise.all(drained);
  const installed = await ClaudeInstalls.installed();
  const isOk = ended === 0;
  const upTo =
    installed && installed.version !== was
      ? `Claude Code is on ${installed.version}`
      : (said.at(-1) ?? "Claude Code is up to date");
  const words = isOk ? upTo : said.slice(-3).join(" ") || `claude update ended with ${ended}`;
  change({
    isUpdating: false,
    ...(isOk && installed ? { installed, isNew: !ClaudeProven.has(installed.version) } : {}),
  });
  Events.publish({ topic: "claude.updated", key: "", data: { isOk, words } });
};

const run = (): ClaudeState => {
  if (state.isUpdating) throw new Refusal("Claude Code is already updating");
  change({ isUpdating: true, output: [] });
  update().catch((error: unknown) => {
    console.error("[claude] the update stopped unexpectedly", error);
    change({ isUpdating: false });
  });
  return state;
};

const prove = (): void => {
  const version = state.installed?.version;
  if (!version || !state.isNew) return;
  const isHeard = liveEntries().some(
    (entry) => entry.version === version && SessionCommands.heardAt(keyOf(entry.id)) >= (entry.startedAt ?? 0),
  );
  if (!isHeard) return;
  ClaudeProven.mark(version);
  change({ isNew: false });
};

const pending = (): ClaudePending[] => {
  const to = ClaudeVersion.pending(state);
  if (!to || !state.installed) return [];
  const at = foundAt.get(to) ?? Date.now();
  foundAt.set(to, at);
  return [{ from: state.installed.version, to, at }];
};

export const ClaudeUpdate = {
  check,
  installedVersion: (): string | undefined => state.installed?.version,
  pending,
  prove,
  run,
  state: (): ClaudeState => state,
};
