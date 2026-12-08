import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { configRoot, isLiveRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Place } from "../../../shared/types/session.ts";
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

export interface Launch {
  seat?: Role;
  agent?: string;
  // Where a new conversation works, which the sidecar keeps beside its role as its seat. A respawn gives none and keeps its seat.
  place?: Place;
  cwd: string;
  prompt: string;
  by: string;
  isHis?: boolean;
  from?: string;
  name?: string;
  model?: string;
  effort?: string;
  sessionId?: string;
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

const seatOf = (agent: string): Role | undefined => {
  const name = agent.replace(/^[^:]+:/, "");
  return Role.find((seat) => agentOf(seat) === name);
};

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

interface Sitting extends Pick<Launch, "seat" | "agent" | "by"> {
  key: string;
  place: Place;
}

// A conversation with no agent of its own is a contributor, the seat /spawn and relay --new give it.
const sitDown = ({ key, seat, agent, place, by }: Sitting): void => {
  const bare = agent?.replace(/^[^:]+:/, "");
  const role = seat ?? (agent ? seatOf(agent) : undefined) ?? "IC";
  Seating.sit(key, { role, ...place, ...(bare ? { agent: bare } : {}), by });
};

const wordsOf = ({ prompt, isHis, from }: Pick<Launch, "prompt" | "isHis" | "from">): string => {
  if (from) return signed({ text: prompt, from });
  return isHis ? prompt : bySidecar(prompt);
};

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const launch = async ({
  seat,
  agent = seat && agentOf(seat),
  place,
  cwd,
  prompt,
  by,
  isHis = false,
  from,
  name,
  model = seat && Seats.termsOf(seat, Seats.teamOf(name)).model,
  effort = seat && Seats.termsOf(seat, Seats.teamOf(name)).effort,
  sessionId,
}: Launch): Promise<Launched> => {
  if (!existsSync(cwd)) return { failed: `the folder ${cwd} does not exist` };
  if (process.env.SIDECAR_LAUNCH === "echo") {
    const key = keyOf(sessionId ?? randomUUID());
    console.info(`[launch] echo ${JSON.stringify({ title: name, agent, model, effort, key, place })}`);
    if (place) sitDown({ key, seat, agent, place, by });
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
  if (place) sitDown({ key, seat, agent, place, by });
  return { key };
};

export const Roles = { agentFor, agentOf, fileOf, flagOf, launch, leadOf, roleOf, seatOf };
