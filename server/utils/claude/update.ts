import * as Events from "../../db/events.ts";
import type { ClaudePending, ClaudeState } from "../../../shared/types/claude.ts";
import type { Download } from "../../../shared/types/download.ts";
import { ClaudeVersion } from "../../../shared/utils/claude.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { SessionCommands } from "../command.ts";
import { keyOf } from "../conversation/list/paths.ts";
import { liveEntries } from "../conversation/list/registry.ts";
import { ClaudeBook } from "./book.ts";
import type { DownloadReader } from "./download.ts";
import { updateFailure } from "./origin/failure.ts";
import { ClaudeInstalls } from "./install.ts";
import { ClaudePolicy } from "./policy.ts";
import { ClaudeProven } from "./proven.ts";
import { ClaudeStates } from "./state.ts";
import { claudeUpdater } from "./origin/updater.ts";

const { change, checked, read } = ClaudeStates;
const foundAt = new Map<string, number>();
let reading: DownloadReader | undefined;
let stuckOn: string | undefined;
let noticedAt: number | undefined;

const look = async (): Promise<ClaudeState> => {
  const [found, newest] = await Promise.all([
    ClaudeInstalls.installed(),
    ClaudeInstalls.latest().catch((error: unknown) => {
      console.error("[claude] could not ask the registry for the newest version", error);
    }),
  ]);
  const state = read();
  const installed = found ?? state.installed;
  const latest = newest ?? state.latest;
  const isNew = !!installed && !ClaudeProven.has(installed.version);
  const isAutomatic = !!latest && latest !== stuckOn && ClaudePolicy.isAutomatic();
  const isSame =
    installed?.version === state.installed?.version &&
    installed?.installedAt === state.installed?.installedAt &&
    latest === state.latest &&
    isNew === state.isNew &&
    isAutomatic === state.isAutomatic;
  if (isSame) return checked();
  const failure = latest === stuckOn ? state.failure : undefined;
  return change({ agreed: ClaudeBook.agreed(), failure, installed, latest, isNew, isAutomatic, checkedAt: Date.now() });
};

const update = async (version: string, isAsked: boolean): Promise<void> => {
  const was = read().installed?.version;
  const updater = claudeUpdater(version);
  reading = updater.download;
  const { ended, said } = await updater.run();
  const installed = (await ClaudeInstalls.installed()) ?? read().installed;
  const isOk = ended === 0 && !!installed && !ClaudeVersion.pending({ installed, latest: version });
  const isIn = `Claude Code is ${installed?.version === was ? "up to date" : `on ${installed?.version}`}`;
  const words = isOk ? isIn : updateFailure(said, ended);
  stuckOn = isOk ? undefined : version;
  change({
    isUpdating: false,
    ...(isOk ? {} : { failure: words, isAutomatic: false }),
    ...(installed ? { installed, isNew: !ClaudeProven.has(installed.version) } : {}),
  });
  if (!isOk) console.error("[claude] the update did not go in", new Error(said.join("\n") || words));
  Events.publish({ topic: "claude.updated", key: "", data: { isAsked, isOk, words } });
  if (isOk) await updater.tidy();
};

const run = (isAsked = true): ClaudeState => {
  const { isUpdating, latest } = read();
  if (isUpdating) throw new Refusal("Claude Code is already updating");
  if (!latest) throw new Refusal("Sidecar has not found a newer version yet");
  const state = change({ failure: undefined, isUpdating: true });
  update(latest, isAsked).catch((error: unknown) => {
    console.error("[claude] the update stopped unexpectedly", error);
    change({ isUpdating: false });
  });
  return state;
};

// One that did not go in waits for the user's press, and is tried again here each time all the same.
const check = async (): Promise<ClaudeState> => {
  const state = await look();
  const isDue = !!ClaudeVersion.pending(state) && !state.isUpdating && ClaudePolicy.isAutomatic();
  return isDue ? run(false) : state;
};

/** How far the update that runs has come. */
const download = async (): Promise<Download | undefined> => (read().isUpdating ? reading?.() : undefined);

/** Looks at once when another program put a version in, which Claude Code does by itself. */
const notice = async (): Promise<void> => {
  const at = ClaudeInstalls.changedAt();
  if (!at || at === noticedAt) return;
  noticedAt = at;
  if (at !== read().installed?.installedAt) await check();
};

const prove = (): void => {
  const { installed, isNew } = read();
  if (!installed || !isNew) return;
  const isHeard = liveEntries().some(
    (entry) =>
      entry.version === installed.version && SessionCommands.heardAt(keyOf(entry.id)) >= (entry.startedAt ?? 0),
  );
  if (!isHeard) return;
  ClaudeProven.mark(installed.version);
  change({ isNew: false });
};

/** The newer version that waits on the user, since Sidecar puts in the others by itself. */
const pending = (): ClaudePending[] => {
  const { installed } = read();
  const to = ClaudeVersion.asked(read());
  if (!to || !installed) return [];
  const at = foundAt.get(to) ?? Date.now();
  foundAt.set(to, at);
  return [{ from: installed.version, to, at }];
};

export const ClaudeUpdate = {
  check,
  download,
  installedVersion: (): string | undefined => read().installed?.version,
  notice,
  pending,
  prove,
  run,
  state: read,
};
