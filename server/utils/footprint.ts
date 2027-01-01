import { totalmem } from "node:os";
import { orderBy, sum } from "es-toolkit";
import { Desktop } from "../../lib/desktop.ts";
import { Pace } from "../../lib/pace.ts";
import { Processes, type RunningProcess } from "../../lib/processes.ts";
import { Projects } from "../../lib/project/store.ts";
import { Refusal } from "../../lib/refusal.ts";
import { failureText } from "../../lib/text.ts";
import type { AgentFootprint, Footprint } from "../../shared/types/footprint.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Seated } from "../../shared/utils/seated.ts";
import { ClaudeDaemon } from "./claude/daemon.ts";
import { sessionOf } from "./conversation/list/index.ts";
import { Moves } from "./conversation/list/move.ts";
import { keyOf } from "./conversation/list/paths.ts";
import { liveEntries } from "./conversation/list/registry.ts";
import { DesktopApp } from "./desktop.ts";
import { DockTabs } from "./dock/index.ts";
import { ShellRuns } from "./shell/runs.ts";
import { Seating } from "./team/seating.ts";

/** An agent's key, or one of the three below, where `OUTSIDE` is a conversation Sidecar did not start. */
type Owner = string;

interface Adopting {
  ownerOf: (pid: number) => Owner | undefined;
  roots: Map<number, Owner>;
  running: RunningProcess[];
}

const OWN = "own";
const TERMINAL = "terminal";
const OUTSIDE = "outside";

const LAUNCHD = 1;

const reading = Pace.shared<Footprint>();

/** The launchers that Sidecar's server and Claude Code's background service were started through, and each of those itself. */
const withLaunchers = (pid: number, byPid: ReadonlyMap<number, RunningProcess>): number[] => {
  const parent = byPid.get(byPid.get(pid)?.parent ?? 0);
  const isLauncher = parent?.command.startsWith(Desktop.launcher.program(Desktop.app()));
  return parent && isLauncher ? [pid, ...withLaunchers(parent.pid, byPid)] : [pid];
};

const rootsOf = (byPid: ReadonlyMap<number, RunningProcess>): Map<number, Owner> => {
  const daemon = ClaudeDaemon.pid();
  const own = [process.pid, daemon, ...DesktopApp.pids()].flatMap((pid) => (pid ? withLaunchers(pid, byPid) : []));
  const roots = new Map<number, Owner>(own.map((pid) => [pid, OWN]));
  for (const pid of DockTabs.pids()) roots.set(pid, TERMINAL);
  for (const { key, pid } of ShellRuns.processes()) roots.set(pid, key);
  const seats = Seating.all();
  for (const { id, pid } of liveEntries()) {
    const host = byPid.get(byPid.get(pid)?.parent ?? 0);
    const isHosted = !!daemon && host?.parent === daemon;
    const key = keyOf(id);
    if (!seats.has(key) && !isHosted) continue;
    const owner = seats.has(key) ? key : OUTSIDE;
    roots.set(pid, owner);
    if (host && isHosted) roots.set(host.pid, owner);
  }
  return roots;
};

/** What outlives its parent goes to launchd, so its environment says who started it, or else the group it was started in. */
const adopt = async ({ ownerOf, roots, running }: Adopting): Promise<void> => {
  const mine = process.getuid?.();
  const left = running.filter(({ parent, pid, user }) => parent === LAUNCHD && user === mine && !roots.has(pid));
  const sessions = await Processes.sessionsOf(left.map(({ pid }) => pid));
  const seats = Seating.all();
  for (const [pid, session] of sessions) {
    const key = Moves.latest(keyOf(session));
    if (seats.has(key)) roots.set(pid, key);
  }
  const groups = new Map<number, Owner>();
  for (const { group, pid } of running) {
    const owner = ownerOf(pid);
    if (owner) groups.set(group, owner);
  }
  for (const { group, pid } of left) {
    const owner = groups.get(group);
    if (owner && !roots.has(pid)) roots.set(pid, owner);
  }
};

const agentOf = (key: string, bytes: number): AgentFootprint[] => {
  const session = sessionOf(key);
  if (!session) return [];
  const project = Projects.find(session.seat.project)?.name;
  return [{ key, name: Seated.nameOf(session), bytes, ...filled({ project }) }];
};

const measure = async (): Promise<Footprint> => {
  const [sizes, running] = await Promise.all([Processes.footprints(), Processes.list()]);
  const byPid = new Map(running.map((one) => [one.pid, one]));
  const roots = rootsOf(byPid);
  const ownerOf = (pid: number): Owner | undefined => {
    const parent = byPid.get(pid)?.parent;
    return roots.get(pid) ?? (parent && parent !== pid ? ownerOf(parent) : undefined);
  };
  await adopt({ ownerOf, roots, running });
  const shares = new Map<Owner, number>();
  for (const { pid } of running) {
    const owner = ownerOf(pid);
    if (owner) shares.set(owner, (shares.get(owner) ?? 0) + (sizes.get(pid) ?? 0));
  }
  const { [OWN]: own = 0, [TERMINAL]: terminal, [OUTSIDE]: _outside, ...keyed } = Object.fromEntries(shares);
  if (!own) throw new Error("its own process was not in the answer");
  const agents = orderBy(
    Object.entries(keyed).flatMap(([key, bytes]) => agentOf(key, bytes)),
    ["bytes"],
    ["desc"],
  );
  const bytes = sum([own, terminal ?? 0, ...agents.map((one) => one.bytes)]);
  return { at: Date.now(), bytes, mac: totalmem(), own, agents, ...filled({ terminal }) };
};

const read = (): Promise<Footprint> =>
  reading("read", () =>
    measure().catch((error: unknown) => {
      throw new Refusal(`The Mac did not say how much memory Sidecar takes: ${failureText(error)}`);
    }),
  );

export const Footprints = { read };
