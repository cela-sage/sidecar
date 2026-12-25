import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Documents } from "../../../db/documents.ts";
import { until } from "../../../../lib/polling.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import { liveSessions } from "../list/index.ts";
import { entryOf, isAlive } from "../list/registry.ts";
import { removeSession } from "./removal.ts";
import { Seating } from "../../team/seating.ts";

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

const Trust = z.object({
  projects: z.record(z.string(), z.object({ hasTrustDialogAccepted: z.boolean().optional() })).default({}),
});

// Claude Code keeps its global config beside CLAUDE_CONFIG_DIR when set, and trusts a folder when it or a parent was accepted.
const isTrusted = (dir: string): boolean => {
  const file = process.env.CLAUDE_CONFIG_DIR
    ? join(process.env.CLAUDE_CONFIG_DIR, ".claude.json")
    : join(homedir(), ".claude.json");
  if (!existsSync(file)) return false;
  const { projects } = Trust.parse(JSON.parse(readFileSync(file, "utf8")));
  for (let at = dir; ; at = dirname(at)) {
    if (projects[at]?.hasTrustDialogAccepted) return true;
    if (dirname(at) === at) return false;
  }
};

// Every probe folder sits under one root outside every project, which the user trusts once, since Sidecar never answers Claude Code's trust prompt.
const start = (): string => {
  const root = join(Sidecar.home(), "probes");
  mkdirSync(root, { recursive: true });
  if (!isTrusted(realpathSync(root)))
    throw new Refusal(
      `Claude Code does not trust ${root} yet, so run claude there once from your terminal and accept`,
      2,
    );
  const dir = realpathSync(mkdtempSync(join(root, "probe-")));
  Documents.put({ kind: KIND, key: dir, value: {} });
  return dir;
};

const isMade = (dir: string): boolean => !!Documents.get({ kind: KIND, key: dir, schema: z.object({}) });

// A start names its probe from the check's SIDECAR_PROBE, or inherits the probe of the conversation that asks for it.
const ownerOf = ({ probe, me }: { probe?: string; me: string }): string | undefined => {
  if (probe && !isMade(probe))
    throw new Refusal(`${probe} is no folder sidecar probe made, so nothing starts in it`, 2);
  return probe ?? (me ? Seating.of(me)?.probe : undefined);
};

// What a probe owns is what it started, by its seat, and what runs in its folder without one, such as a bare claude.
const ownedBy = (dir: string): string[] => {
  const listed = liveSessions().filter((one) => one.seat?.probe === dir || holds(dir, one.cwd));
  return uniq([...listed.map((one) => one.key), ...Seating.ofProbe(dir)]);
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
