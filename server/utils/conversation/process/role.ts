import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SidecarConfig } from "../../../../lib/config.ts";
import { configRoot, isLiveRoot, Sidecar } from "../../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../../shared/types/conversation/status.ts";
import { Role, type Project } from "../../../../shared/types/workstream/state.ts";
import type { VoicePick } from "../../../../shared/utils/project/index.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Personality } from "../../personality/index.ts";
import { Projects } from "../../../../lib/project/store.ts";
import { Faces } from "../list/avatar.ts";
import { keyOf } from "../list/paths.ts";
import { liveEntries, newestFirst } from "../list/registry.ts";
import { bySidecar, signed } from "../reach/marker.ts";
import { AgentLog } from "../../log/index.ts";
import { ProjectHome } from "../../project/home.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { Spawns } from "./spawn.ts";
import { GlobalConfig } from "../../claude/global-config.ts";
import { Job, type JobStart } from "../../claude/job.ts";
import { Env } from "../../../../lib/env.ts";

interface Start {
  agent?: string;
  name?: string;
  cwd: string;
  /** The project whose other folders it reaches too. */
  project?: string;
  prompt: string;
  by: string;
  isHis?: boolean;
  isYours?: boolean;
  from?: string;
  model?: string;
  effort?: string;
  probe?: string;
}

export interface Launch extends Omit<Start, "cwd"> {
  seat: Seat;
  /** The folder it opens in, where that is not its seat's own. */
  cwd?: string;
  face?: string;
  /** How it texts, where the user picked it, instead of a personality drafted for it. */
  voice?: VoicePick;
}

export type Relaunch = Start;

export type Launched = JobStart;

const AGENTS: Record<Role, string> = {
  EA: "executive-assistant",
  OA: "one-off-assistant",
  DL: "domain-lead",
  SL: "solution-lead",
  AL: "accountable-lead",
  IC: "individual-contributor",
};

const bareOf = (agent: string): string => agent.replace(/^[^:]+:/, "");

const fileIn = (folder: string, agent: string): string | undefined => {
  const path = join(folder, "agents", `${agent}.md`);
  return existsSync(path) ? path : undefined;
};

const yoursOf = (agent: string): string | undefined => (GlobalConfig.isOn() ? fileIn(configRoot(), agent) : undefined);

// The same order Claude Code resolves --agent in, so a file of the user's own wins over the plugin's.
const pathOf = (agent: string): string | undefined => yoursOf(agent) ?? fileIn(Sidecar.root(), agent);

// An agent that only the user's global folder holds starts with no role at all while that folder stays out.
const known = (agent?: string): string | undefined => {
  if (!agent) return undefined;
  const bare = bareOf(agent);
  return pathOf(bare) || !fileIn(configRoot(), bare) ? agent : undefined;
};

const agentOf = (role: Role): string => known(SidecarConfig.read().agents?.[role]) ?? AGENTS[role];

const fileOf = (role: Role): string | undefined => pathOf(agentOf(role));

// A plugin's agent answers to its namespaced name when the user keeps no copy of it.
const flagOf = (agent: string): string => (yoursOf(agent) ? agent : `sidecar:${agent}`);

// A seat names the agent it started as, and one that was given a role later, such as by a drop, runs its role's.
const agentFor = (seat?: Seat): { agent: string; file?: string } | undefined => {
  const agent = known(seat?.agent) ?? (seat?.role && agentOf(seat.role));
  if (!agent) return undefined;
  const file = pathOf(agent);
  return { agent: flagOf(agent), ...filled({ file }) };
};

const seatOf = (agent: string): Role | undefined =>
  Role.find((seat) => [AGENTS[seat], SidecarConfig.read().agents?.[seat]].includes(bareOf(agent)));

// The Domain Lead running on a project's domain, or on any of its domains when none is named.
const leadOf = (project: Project, domain?: string): { key: string; name: string } | undefined => {
  const seats = Seating.all();
  const leads = liveEntries().filter((one) => {
    const seat = seats.get(keyOf(one.id));
    return seat?.role === "DL" && seat.project === project.key && (!domain || seat.domain === domain);
  });
  const [entry] = newestFirst(leads);
  return entry ? { key: keyOf(entry.id), name: entry.name ?? keyOf(entry.id) } : undefined;
};

const wordsOf = ({ prompt, isHis, from }: Pick<Launch, "prompt" | "isHis" | "from">): string => {
  if (from) return signed({ text: prompt, from });
  return isHis ? prompt : bySidecar(prompt);
};

const background = async ({
  agent,
  cwd,
  project,
  prompt,
  by,
  isHis = false,
  isYours,
  from,
  name,
  model,
  effort,
}: Relaunch): Promise<Launched> => {
  if (!existsSync(cwd)) return { failed: `the folder ${cwd} does not exist` };
  const words = wordsOf({ prompt, isHis, from });
  if (Env.sidecar.isEcho) {
    const key = keyOf(randomUUID());
    const reach = Job.reachOf({ cwd, project });
    console.info(
      `[launch] echo ${JSON.stringify({ title: name, agent, model, effort, key, cwd, reach, prompt: words })}`,
    );
    return { key };
  }
  if (!isLiveRoot()) {
    const failed = "a test server starts no conversation";
    console.error(`[launch] ${name ?? agent ?? "a conversation"} not started: ${failed}`);
    return { failed };
  }
  const args = [
    ...(agent ? ["--agent", agent] : []),
    ...(name ? ["--name", name] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
  ];
  const ran = await Job.start({ cwd, project, args, words, isYours });
  const key = "key" in ran ? ran.key : undefined;
  if (key) Spawns.record({ key, by });
  AgentLog.started({ by, effort, key, model, project, role: agent ? seatOf(agent) : undefined });
  return ran;
};

// claude --bg picks its own key even when given --session-id, so the seat is written under the key it prints, and what a probe's conversation starts belongs to that probe too.
const seated = async ({ seat, probe, face, voice, ...start }: Launch): Promise<Launched> => {
  const owner = probe ?? Seating.of(start.by)?.probe;
  const { role, team } = seat;
  const terms = role ? Seats.termsOf(role, team) : undefined;
  const agent = known(start.agent) ?? (role && agentOf(role));
  const model = start.model ?? terms?.model;
  const effort = start.effort ?? terms?.effort;
  const placed = { ...seat, ...(agent ? { agent: bareOf(agent) } : {}), ...filled({ probe: owner }) };
  const cwd = start.cwd ?? (await ProjectHome.folderFor(seat));
  if (!cwd) return { failed: "its seat names no project folder to start in" };
  const drafting = Personality.begin(placed, voice);
  const ran = await background({
    ...start,
    cwd,
    ...(seat.project && !owner ? { project: seat.project } : {}),
    ...filled({ agent, model, effort }),
  });
  if (!("key" in ran) || !ran.key) return ran;
  if (face) Faces.draw({ key: ran.key, project: Projects.find(seat.project)?.token ?? "", name: face });
  Seating.sit(ran.key, placed);
  Personality.hold(ran.key, drafting);
  return ran;
};

const starting = new Set<Promise<Launched>>();

const launch = (asked: Launch): Promise<Launched> => {
  const running = seated(asked);
  starting.add(running);
  void running.finally(() => starting.delete(running));
  return running;
};

// A new conversation's first hooks run before claude --bg prints its key, so a reader of its seat waits these out.
const started = async (): Promise<void> => {
  await Promise.allSettled(starting);
};

const relaunch = (given: Relaunch): Promise<Launched> => background(given);

export const Roles = { agentFor, agentOf, bareOf, fileOf, flagOf, known, launch, leadOf, relaunch, seatOf, started };
