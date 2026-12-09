import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { Documents } from "../../db/documents.ts";
import { until } from "../../../lib/polling.ts";
import { liveSessions } from "./index.ts";
import { entryOf, isAlive } from "./registry.ts";
import { removeSession } from "./removal.ts";

export interface ProbeEnded {
  removed: string[];
  refused: string[];
}

const KIND = "probe";

const holds = (dir: string, cwd: string): boolean => cwd === dir || cwd.startsWith(`${dir}/`);

// removeSession stops only a job claude agents lists, and anything else running in a probe's folder is the probe's too.
const stopped = async (key: string): Promise<boolean> => {
  const pid = entryOf(key)?.pid;
  if (!pid || !isAlive(pid)) return true;
  process.kill(pid, "SIGTERM");
  return await until(() => !isAlive(pid), { every: 100, within: 3000 });
};

const start = (): string => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "sidecar-probe-")));
  Documents.put({ kind: KIND, key: dir, value: {} });
  return dir;
};

// Only a folder this server made is swept, so a mistyped path can never take real conversations with it.
const end = async (dir: string): Promise<ProbeEnded> => {
  if (!Documents.get({ kind: KIND, key: dir, schema: z.object({}) }))
    throw new Refusal(`${dir} is no folder sidecar probe made, so nothing in it is removed`, 2);
  const inside = liveSessions().filter((one) => holds(dir, one.cwd));
  const removed: string[] = [];
  const refused: string[] = [];
  for (const { key } of inside) {
    const removal = await removeSession(key);
    if (removal.refused) refused.push(`${key}: ${removal.refused}`);
    else if (!(await stopped(key))) refused.push(`${key}: its process did not stop`);
    else removed.push(key);
  }
  rmSync(dir, { recursive: true, force: true });
  Documents.drop(KIND, dir);
  return { removed, refused };
};

export const Probes = { end, start };
