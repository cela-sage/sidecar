import { difference, sortBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import { ShellState, type ShellRun } from "../../../shared/types/shell.ts";

const KIND = "shell.run";
const KEPT = 200;
const LANDED_MS = 60_000;

const Run = z.object({
  id: z.string(),
  key: z.string(),
  command: z.string(),
  by: z.literal("agent").optional(),
  message: z.string().optional(),
  startedAt: z.number(),
  state: z.enum(ShellState),
  isAsking: z.boolean().optional(),
  printed: z.string().optional(),
  exit: z.number().optional(),
  ms: z.number().optional(),
}) satisfies z.ZodType<ShellRun>;

// A landed run is in the transcript, so it stays here only until the stream brings its rows, unless a message or an agent's own row shows it.
const isKept = ({ by, message, state, startedAt, ms = 0 }: ShellRun, now: number): boolean =>
  !!by || !!message || state !== "landed" || now - startedAt - ms < LANDED_MS;

const all = (): ShellRun[] => {
  const now = Date.now();
  const stored = Documents.all(KIND, Run).map(({ value }) => value);
  const runs = sortBy(stored, ["startedAt"]);
  const kept = runs.filter((run) => isKept(run, now)).slice(-KEPT);
  for (const gone of difference(runs, kept)) Documents.drop(KIND, gone.id);
  return kept;
};

const get = (id: string): ShellRun | undefined => Documents.get({ kind: KIND, key: id, schema: Run });

const add = (run: ShellRun): void => Documents.put({ kind: KIND, key: run.id, value: run });

const change = (id: string, patch: Partial<ShellRun>): ShellRun | undefined => {
  const run = get(id);
  if (!run) return undefined;
  const next = { ...run, ...patch };
  Documents.put({ kind: KIND, key: id, value: next });
  return next;
};

const drop = (id: string): void => {
  Documents.drop(KIND, id);
};

export const ShellLedger = { add, all, change, drop, get };
