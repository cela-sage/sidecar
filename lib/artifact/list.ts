import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { uniq } from "es-toolkit";
import type { Moved } from "../../shared/types/conversation/status.ts";
import { readTextSafe } from "../file.ts";
import { splitLines } from "../text.ts";
import { configRoot } from "../sidecar/paths.ts";
import { Env } from "../env.ts";

const PREFIX = "session-";

const home = (): string => join(configRoot(), "artifacts");

const fileOf = (sid = Env.claude.session): string => (sid ? join(home(), `${PREFIX}${sid.slice(0, 8)}`) : "");

const keyOf = (name: string): string => (name.startsWith(PREFIX) ? name.slice(PREFIX.length) : "");

const entries = (sid?: string): string[] => {
  const names = splitLines(readTextSafe(fileOf(sid)) ?? "").map((line) => line.trim());
  return uniq(names.filter(Boolean));
};

const record = (entry: string, sid?: string): void => {
  const file = fileOf(sid);
  if (!file) return;
  mkdirSync(dirname(file), { recursive: true });
  if (!entries(sid).includes(entry)) appendFileSync(file, `${entry}\n`);
};

const carry = ({ from, to }: Moved): void => {
  const had = readTextSafe(fileOf(from));
  if (!had) return;
  writeFileSync(fileOf(to), `${had}${readTextSafe(fileOf(to)) ?? ""}`);
  rmSync(fileOf(from));
};

export const ArtifactLists = { carry, entries, home, keyOf, record };
