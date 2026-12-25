import { appendFileSync, mkdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import type { LogEntry } from "../../shared/types/log.ts";
import { listDir } from "../file.ts";
import { Sidecar } from "../sidecar/paths.ts";

const KEPT_DAYS = 7;
const DAY_MS = 24 * 60 * 60_000;
const FILE = /^\d{4}-\d{2}-\d{2}\.jsonl$/;

const folder = (): string => join(Sidecar.home(), "log");

const fileOf = (at: number): string => `${new Date(at).toISOString().slice(0, 10)}.jsonl`;

/** Deletes every day's file but the last seven, today's included. */
const forget = (now = Date.now()): void => {
  const oldest = fileOf(now - (KEPT_DAYS - 1) * DAY_MS);
  for (const name of listDir(folder())) if (FILE.test(name) && name < oldest) rmSync(join(folder(), name));
};

const append = (file: string, entry: LogEntry): void => {
  mkdirSync(folder(), { mode: 0o700, recursive: true });
  appendFileSync(join(folder(), file), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
};

export const LogDay = { append, fileOf, forget };
