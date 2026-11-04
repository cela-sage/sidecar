import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { ShellState, type ShellRun } from "../../../shared/types/shell.ts";

const KEPT = 200;
const LANDED_MS = 60_000;

const Stored = z.array(
  z.object({
    id: z.string(),
    key: z.string(),
    command: z.string(),
    folder: z.string(),
    startedAt: z.number(),
    state: z.enum(ShellState),
    tab: z.string().optional(),
    ranAt: z.number().optional(),
    isFrozen: z.boolean().optional(),
    exit: z.number().optional(),
    ms: z.number().optional(),
  }),
);

const file = (): string => join(Sidecar.home(), "shell-runs.json");

const all = (): ShellRun[] => {
  try {
    return Stored.parse(JSON.parse(readTextSafe(file()) ?? "[]"));
  } catch {
    return [];
  }
};

// A landed run is in the transcript, so it stays here only for the moment before the stream brings its rows.
const save = (runs: ShellRun[]): void => {
  const now = Date.now();
  const kept = runs.filter(({ state, startedAt, ms = 0 }) => state !== "landed" || now - startedAt - ms < LANDED_MS);
  mkdirSync(dirname(file()), { recursive: true });
  writeFileSync(file(), `${JSON.stringify(kept.slice(-KEPT), undefined, 2)}\n`);
};

const get = (id: string): ShellRun | undefined => all().find((run) => run.id === id);

const add = (run: ShellRun): void => save([...all(), run]);

const change = (id: string, patch: Partial<ShellRun>): ShellRun | undefined => {
  const runs = all().map((run) => (run.id === id ? { ...run, ...patch } : run));
  save(runs);
  return runs.find((run) => run.id === id);
};

const drop = (id: string): void => save(all().filter((run) => run.id !== id));

export const ShellLedger = { add, all, change, drop, get };
