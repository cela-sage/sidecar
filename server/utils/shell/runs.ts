import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { clamp } from "es-toolkit";
import { createError } from "h3";
import z from "zod";
import * as Events from "../../db/events.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { ShellLanding, ShellRun } from "../../../shared/types/shell.ts";
import { ShellRow, type ShellSaved } from "../../../shared/utils/shell.ts";
import { DockTabs } from "../dock/index.ts";
import { Asked } from "../question/record.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { shownFolderOf } from "../file/tree.ts";
import { ShellLedger } from "./ledger.ts";
import { ShellScreen, type ShellPrinted } from "./screen.ts";
import { Env } from "../../../lib/env.ts";

export interface ShellPress {
  key: string;
  command: string;
  cols: number;
}

interface Holding {
  cols: number;
  maxChars: number;
  screen?: ShellScreen;
  ranAt?: number;
  isFrozen?: boolean;
  isStopping?: boolean;
}

const ROWS = 24;
const READY = "sidecar-shell-ready";
const LAND = "sidecar-shell-land";
const PAGERS = { PAGER: "cat", GIT_PAGER: "cat", MANPAGER: "cat", GH_PAGER: "cat" };
const SHELLS = new Set(["zsh", "bash"]);
const OUTPUT_CHARS = { default: 30_000, least: 4000, most: 128_000 };
const Ready = z.object({ isBusy: z.boolean(), maxChars: z.number().optional().catch(undefined) });

const holdings = new Map<string, Holding>();

const changed = (run?: ShellRun): void => {
  if (run) Events.publish({ topic: "shell.changed", key: run.key, data: { key: run.key, id: run.id } });
};

const change = (id: string, patch: Partial<ShellRun>): void => changed(ShellLedger.change(id, patch));

// A login shell alone misses the rc's aliases and direnv's PATH, which the terminal's own prompt has, so ac would not be found.
const argvOf = (command: string): [string, ...string[]] => {
  const own = Env.machine.shell;
  const [file, dialect] = SHELLS.has(basename(own)) ? [own, basename(own)] : ["/bin/zsh", "zsh"];
  const quoted = `'${command.replaceAll("'", `'\\''`)}'`;
  return [file, "-il", "-c", `eval "$(direnv export ${dialect} 2>/dev/null)"; eval ${quoted}`];
};

const savedOf = ({ key, id }: ShellRun, text: string): ShellSaved => {
  const transcript = transcriptOf(Moves.latest(key))?.path;
  const folder = transcript ? join(dirname(transcript), basename(transcript, ".jsonl")) : Sidecar.home();
  const path = join(folder, "tool-results", `shell-${id}.txt`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return { path, size: `${(Buffer.byteLength(text) / 1024).toFixed(1)}KB` };
};

export interface RunsPrintedRowOptions {
  run: ShellRun;
  printed: ShellPrinted;
  holding: Holding;
  exit: number;
}

const printedRow = ({ run, printed: { text, wasFullScreen }, holding, exit }: RunsPrintedRowOptions): string => {
  const screenTail = !text && wasFullScreen ? ShellRow.FULL : "";
  const tail = holding.isFrozen ? ShellRow.HELD : screenTail;
  const stdout = [text, tail].filter(Boolean).join("\n");
  const stderr = holding.isStopping ? ShellRow.INTERRUPTED : "";
  const limit = clamp(holding.maxChars, OUTPUT_CHARS.least, OUTPUT_CHARS.most);
  return ShellRow.output({ stdout, stderr, exit, ...(stdout.length > limit ? { saved: savedOf(run, stdout) } : {}) });
};

export interface RunsEndedOptions {
  run: ShellRun;
  holding: Holding;
  ending: { exitCode: number; signal?: number };
}

const ended = async ({ run, holding, ending }: RunsEndedOptions): Promise<void> => {
  const killed = ending.signal ? 128 + ending.signal : ending.exitCode;
  const exit = holding.isStopping ? ShellRow.STOPPED_EXIT : killed;
  const ms = Date.now() - (holding.ranAt ?? run.startedAt);
  holdings.delete(run.id);
  change(run.id, { state: "landing", exit, ms });
  const printed = (await holding.screen?.read()) ?? { text: "", wasFullScreen: false };
  const landing: ShellLanding = {
    id: run.id,
    input: ShellRow.input(run.command),
    ms,
    startedAt: run.startedAt,
    output: printedRow({ run, printed, holding, exit }),
    isStopped: !!holding.isStopping,
  };
  const sent = await deliver({
    key: run.key,
    text: JSON.stringify({ do: "command", name: LAND, args: JSON.stringify(landing) }),
  });
  if (sent.delivered) return;
  change(run.id, { state: "missed" });
  const { tab } = ShellLedger.get(run.id) ?? {};
  if (tab) await DockTabs.close(tab);
};

// The freeze sits in onInput, which runs before the pty hears the key, so nothing that key makes the command print can reach the text.
const start = (id: string): void => {
  const run = ShellLedger.get(id);
  const holding = holdings.get(id);
  if (run?.state !== "waiting" || !holding) return;
  const folder = shownFolderOf(run.key) ?? run.folder;
  const screen = ShellScreen.open({ cols: holding.cols, rows: ROWS });
  holding.screen = screen;
  const ranAt = Date.now();
  holding.ranAt = ranAt;
  const tab = DockTabs.row({
    key: run.key,
    argv: argvOf(run.command),
    env: PAGERS,
    folder,
    cols: holding.cols,
    rows: ROWS,
    onOutput: (data) => {
      if (!holding.isFrozen) screen.feed(data);
    },
    onInput: (data) => {
      if (holding.isFrozen || !ShellScreen.carriesText(data)) return;
      holding.isFrozen = true;
      change(id, { isFrozen: true });
    },
    onResize: (size) => {
      if (!holding.isFrozen) screen.resize(size);
    },
    onExit: (ending) => {
      void ended({ run, holding, ending }).catch((error: unknown) => {
        console.error(`[shell] run ${id} did not land`, error);
        change(id, { state: "missed" });
      });
    },
  });
  change(id, { state: "running", folder, tab, ranAt });
};

const press = async ({ key, command, cols }: ShellPress): Promise<ShellRun> => {
  const folder = shownFolderOf(key);
  if (!folder) throw createError({ statusCode: 404, statusMessage: "No such conversation" });
  const run: ShellRun = { id: randomUUID(), key, command, folder, startedAt: Date.now(), state: "waiting" };
  ShellLedger.add(run);
  const { isReached, answer } = await Asked.session({ key, name: READY, args: run.id, schema: Ready });
  if (!answer) {
    ShellLedger.drop(run.id);
    const statusMessage = isReached
      ? "This conversation started before Run, so put it to sleep and wake it up first"
      : "Wake this conversation up first";
    throw createError({ statusCode: 409, statusMessage });
  }
  holdings.set(run.id, { cols, maxChars: answer.maxChars ?? OUTPUT_CHARS.default });
  changed(run);
  if (!answer.isBusy) start(run.id);
  return ShellLedger.get(run.id) ?? run;
};

const of = (key: string): ShellRun[] => {
  const latest = Moves.latest(key);
  return ShellLedger.all().filter((run) => Moves.latest(run.key) === latest);
};

const cancel = (id: string): void => {
  const run = ShellLedger.get(id);
  if (run?.state !== "waiting") return;
  holdings.delete(id);
  ShellLedger.drop(id);
  changed(run);
};

const stop = async (id: string): Promise<void> => {
  const { state, tab } = ShellLedger.get(id) ?? {};
  const holding = holdings.get(id);
  if (state !== "running" || !tab || !holding) return;
  holding.isStopping = true;
  await DockTabs.stop(tab);
};

const landed = async (id: string): Promise<void> => {
  const { state, tab } = ShellLedger.get(id) ?? {};
  if (state !== "landing") return;
  change(id, { state: "landed" });
  if (tab) await DockTabs.close(tab);
};

// A restart kills every pty with the server, and what they printed was only in its memory.
const recover = (): void => {
  for (const { id, state } of ShellLedger.all()) {
    if (state === "waiting" || state === "running" || state === "landing") change(id, { state: "restarted" });
  }
};

export const ShellRuns = { cancel, go: start, landed, of, press, recover, stop };
