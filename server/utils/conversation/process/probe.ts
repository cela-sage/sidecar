import { mkdirSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { Pace } from "../../../../lib/pace.ts";
import { Refusal } from "../../../../lib/refusal.ts";
import { Documents } from "../../../db/documents.ts";
import { FolderTrust } from "../../../../lib/project/trust.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { FolderAsks } from "../../project/folder/trust.ts";
import { jobs } from "../list/jobs.ts";
import { keyOf } from "../list/paths.ts";
import { entryOf, liveEntries } from "../list/registry.ts";
import { removeSession } from "./removal.ts";
import { Seating } from "../../team/seating.ts";
import { Processes } from "../../../../lib/processes.ts";

export interface ProbeEnded {
  removed: string[];
  refused: string[];
}

const KIND = "probe";

const holds = (dir: string, cwd: string): boolean => cwd === dir || cwd.startsWith(`${dir}/`);

const stopped = async (key: string): Promise<boolean> => {
  const pid = entryOf(key)?.pid;
  if (!pid || !Processes.isAlive(pid)) return true;
  process.kill(pid, "SIGTERM");
  return await Pace.until(() => !Processes.isAlive(pid), { every: 100, within: 3000 });
};

// Every probe folder sits under one root outside every project, which the user trusts once, since a check can put anything in it.
const start = async (): Promise<string> => {
  const root = FolderAsks.probes();
  mkdirSync(root, { recursive: true });
  if (!(await FolderTrust.isGiven(realpathSync(root)))) {
    FolderAsks.missed([root]);
    throw new Refusal(
      `Claude Code does not trust ${root} yet, so nothing starts there until ${SidecarConfig.user()} presses Trust for it in Waits for you`,
      2,
    );
  }
  const dir = realpathSync(mkdtempSync(join(root, "probe-")));
  Documents.put({ kind: KIND, key: dir, value: {} });
  return dir;
};

const isMade = (dir: string): boolean => !!Documents.get({ kind: KIND, key: dir, schema: z.object({}) });

const ownerOf = ({ probe, me }: { probe?: string; me: string }): string | undefined => {
  if (probe && !isMade(probe))
    throw new Refusal(`${probe} is no folder sidecar probe made, so nothing starts in it`, 2);
  return probe ?? (me ? Seating.of(me)?.probe : undefined);
};

const ownedBy = (dir: string): string[] => {
  const started = [...jobs(), ...liveEntries().map(({ cwd, id }) => ({ cwd, key: keyOf(id) }))];
  const inside = started.flatMap(({ cwd, key }) => (cwd && holds(dir, cwd) ? [key] : []));
  return uniq([...inside, ...Seating.ofProbe(dir)]);
};

// Only a probe this server made is swept, so a mistyped path can never take real conversations with it.
const end = async (dir: string): Promise<ProbeEnded> => {
  if (!isMade(dir)) throw new Refusal(`${dir} is no folder sidecar probe made, so nothing in it is removed`, 2);
  const removed: string[] = [];
  const refused: string[] = [];
  for (const key of ownedBy(dir)) {
    const removal = await removeSession(key);
    if (removal.refused) refused.push(`${key}: ${removal.refused}`);
    else if (!(await stopped(key))) refused.push(`${key}: its process did not stop`);
    else {
      Seating.unsit(key);
      removed.push(key);
    }
  }
  rmSync(dir, { recursive: true, force: true });
  Documents.drop(KIND, dir);
  return { removed, refused };
};

export const Probes = { end, ownerOf, start };
