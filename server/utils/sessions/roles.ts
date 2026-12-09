import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { configRoot, isLiveRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Seat } from "../../../shared/types/session.ts";
import { Role, type LeadRole, type Project } from "../../../shared/types/task.ts";
import { DomainSeats } from "../../../shared/utils/domain-seats.ts";
import { QaTitles } from "../../../shared/utils/qa.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Domains } from "../tasks/domains.ts";
import { keyOf } from "./paths.ts";
import { liveEntries } from "./registry.ts";
import { bySidecar, signed } from "./relay.ts";
import { Seating } from "./seating.ts";
import { Seats } from "./seats.ts";
import { Spawns } from "./spawns.ts";
import { Host } from "../../../lib/host/index.ts";
import { failureText } from "../../../lib/text.ts";

interface Start {
  agent?: string;
  cwd: string;
  prompt: string;
  by: string;
  isHis?: boolean;
  from?: string;
  name?: string;
  model?: string;
  effort?: string;
}

export interface Launch extends Start {
  seat: Seat;
}

export interface Relaunch extends Start {
  sessionId: string;
}

export type Launched = { key?: string } | { failed: string };

const START_MS = 30_000;
const AGENTS: Record<Role, string> = {
  EA: "executive-assistant",
  DL: "domain-lead",
  SL: "solution-lead",
  AL: "accountable-lead",
  IC: "individual-contributor",
};

const run = promisify(execFile);

const agentOf = (role: Role): string => SidecarConfig.read().agents?.[role] || AGENTS[role];

// The same order Claude Code resolves --agent in, so a file of the user's own wins over the plugin's.
const pathOf = (agent: string): string | undefined =>
  [configRoot(), Sidecar.root()]
    .map((folder) => join(folder, "agents", `${agent}.md`))
    .find((path) => existsSync(path));

const fileOf = (role: Role): string | undefined => pathOf(agentOf(role));

// A plugin's agent answers to its namespaced name when the user keeps no copy of it.
const flagOf = (agent: string): string =>
  existsSync(join(configRoot(), "agents", `${agent}.md`)) ? agent : `sidecar:${agent}`;

const agentFor = (name: string): { agent: string; file?: string } | undefined => {
  if (QaTitles.slugOf(name)) {
    const file = pathOf(QaTitles.AGENT);
    return { agent: flagOf(QaTitles.AGENT), ...(file ? { file } : {}) };
  }
  const seat = Titles.parse(name)?.role;
  const file = seat && fileOf(seat);
  return seat ? { agent: agentOf(seat), ...(file ? { file } : {}) } : undefined;
};

const roleOf = (agent?: string): LeadRole => {
  const seats: LeadRole[] = ["AL", "SL", "IC"];
  return seats.find((seat) => agentOf(seat) === agent) ?? "IC";
};

const bareOf = (agent: string): string => agent.replace(/^[^:]+:/, "");

const seatOf = (agent: string): Role | undefined => Role.find((seat) => agentOf(seat) === bareOf(agent));

const leadOf = (project: Project, domain?: string): { key: string; name: string } | undefined => {
  const places = Domains.placesOf(project.key);
  const [entry] = liveEntries()
    .filter((one) => {
      const title = one.name ? Titles.parse(one.name) : undefined;
      if (title?.role !== "DL" || title.token !== project.token) return false;
      return !domain || DomainSeats.homeOf(title, places) === domain.toLowerCase();
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return entry?.name ? { key: keyOf(entry.id), name: entry.name } : undefined;
};

const wordsOf = ({ prompt, isHis, from }: Pick<Launch, "prompt" | "isHis" | "from">): string => {
  if (from) return signed({ text: prompt, from });
  return isHis ? prompt : bySidecar(prompt);
};

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const background = async ({
  agent,
  cwd,
  prompt,
  by,
  isHis = false,
  from,
  name,
  model,
  effort,
  sessionId,
}: Start & { sessionId?: string }): Promise<Launched> => {
  if (!existsSync(cwd)) return { failed: `the folder ${cwd} does not exist` };
  if (process.env.SIDECAR_LAUNCH === "echo") {
    const key = keyOf(sessionId ?? randomUUID());
    console.info(`[launch] echo ${JSON.stringify({ title: name, agent, model, effort, key })}`);
    return { key };
  }
  if (!isLiveRoot()) {
    const failed = "a test server starts no conversation";
    console.error(`[launch] ${name ?? agent ?? "a conversation"} not started: ${failed}`);
    return { failed };
  }
  const args = [
    "--bg",
    ...(agent ? ["--agent", agent] : []),
    ...(name ? ["--name", name] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    ...(sessionId ? ["--session-id", sessionId] : []),
    "--",
    wordsOf({ prompt, isHis, from }),
  ];
  const ran = await run(Host.binary(), args, { cwd, env: Host.env(), timeout: START_MS }).catch((error: unknown) => ({
    failed: failureText(error),
  }));
  if ("failed" in ran) return ran;
  const [key] = ran.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) return {};
  Spawns.record({ key, by });
  return { key };
};

// claude --bg picks its own key even when given --session-id, so the seat is written under the key it prints.
const launch = async ({ seat, ...start }: Launch): Promise<Launched> => {
  const { role, team } = seat;
  const terms = role ? Seats.termsOf(role, team) : undefined;
  const agent = start.agent ?? (role && agentOf(role));
  const model = start.model ?? terms?.model;
  const effort = start.effort ?? terms?.effort;
  const ran = await background({
    ...start,
    ...(agent ? { agent } : {}),
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
  });
  if ("key" in ran && ran.key) Seating.sit(ran.key, { ...seat, ...(agent ? { agent: bareOf(agent) } : {}) });
  return ran;
};

const relaunch = (given: Relaunch): Promise<Launched> => background(given);

export const Roles = { agentFor, agentOf, fileOf, flagOf, launch, leadOf, relaunch, roleOf, seatOf };
