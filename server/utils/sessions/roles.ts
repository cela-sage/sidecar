import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { configRoot, isLiveRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { Place, Seat } from "../../../shared/types/session.ts";
import { Role, type LeadRole, type Project } from "../../../shared/types/task.ts";
import { Seated } from "../../../shared/utils/seated.ts";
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

const agentFor = (seat?: Seat): { agent: string; file?: string } | undefined => {
  if (Seated.isQa(seat)) {
    const file = pathOf(Seated.QA_AGENT);
    return { agent: flagOf(Seated.QA_AGENT), ...(file ? { file } : {}) };
  }
  const role = seat?.role;
  const file = role && fileOf(role);
  return role ? { agent: agentOf(role), ...(file ? { file } : {}) } : undefined;
};

const roleOf = (agent?: string): LeadRole => {
  const seats: LeadRole[] = ["AL", "SL", "IC"];
  return seats.find((seat) => agentOf(seat) === agent) ?? "IC";
};

const seatOf = (agent: string): Role | undefined => {
  const name = agent.replace(/^[^:]+:/, "");
  return Role.find((seat) => agentOf(seat) === name);
};

// The Domain Lead running on a project's domain, or on any of its domains when none is named.
const leadOf = (project: Project, domain?: string): { key: string; name: string } | undefined => {
  const seats = Seating.all();
  const [entry] = liveEntries()
    .filter((one) => {
      const seat = seats.get(keyOf(one.id));
      if (seat?.role !== "DL" || seat.project !== project.key) return false;
      return !domain || seat.domain === domain.toLowerCase();
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return entry ? { key: keyOf(entry.id), name: entry.name ?? keyOf(entry.id) } : undefined;
};

interface Sitting extends Pick<Launch, "seat" | "agent" | "by"> {
  key: string;
  place: Place;
}

// The role is the place's, the launch's or its agent's. A conversation with none of them is one of yours.
const sitDown = ({ key, seat, agent, place, by }: Sitting): void => {
  const bare = agent?.replace(/^[^:]+:/, "");
  const role = place.role ?? seat ?? (agent ? seatOf(agent) : undefined);
  Seating.sit(key, { ...place, ...(role ? { role } : {}), ...(bare ? { agent: bare } : {}), by });
};

const wordsOf = ({ prompt, isHis, from }: Pick<Launch, "prompt" | "isHis" | "from">): string => {
  if (from) return signed({ text: prompt, from });
  return isHis ? prompt : bySidecar(prompt);
};

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
// A placed conversation's id is chosen here, so its seat is saved before its first hook asks for it.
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
  model = seat && Seats.termsOf(seat, place?.team).model,
  effort = seat && Seats.termsOf(seat, place?.team).effort,
  sessionId,
}: Launch): Promise<Launched> => {
  if (!existsSync(cwd)) return { failed: `the folder ${cwd} does not exist` };
  const id = sessionId ?? (place ? randomUUID() : undefined);
  const planned = id ? keyOf(id) : undefined;
  const sitting = place ? { seat, agent, place, by } : undefined;
  if (planned && sitting) sitDown({ key: planned, ...sitting });
  if (process.env.SIDECAR_LAUNCH === "echo") {
    const key = planned ?? keyOf(randomUUID());
    console.info(`[launch] echo ${JSON.stringify({ title: name, agent, model, effort, key, place })}`);
    return { key };
  }
  const unseat = (): void => {
    if (planned && sitting) Seating.drop(planned);
  };
  if (!isLiveRoot()) {
    const failed = "a test server starts no conversation";
    console.error(`[launch] ${name ?? agent ?? "a conversation"} not started: ${failed}`);
    unseat();
    return { failed };
  }
  const args = [
    "--bg",
    ...(agent ? ["--agent", agent] : []),
    ...(name ? ["--name", name] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    ...(id ? ["--session-id", id] : []),
    "--",
    wordsOf({ prompt, isHis, from }),
  ];
  const ran = await run(Host.binary(), args, { cwd, env: Host.env(), timeout: START_MS }).catch((error: unknown) => ({
    failed: failureText(error),
  }));
  if ("failed" in ran) {
    unseat();
    return ran;
  }
  const [key] = ran.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) return {};
  Spawns.record({ key, by });
  if (sitting && key !== planned) sitDown({ key, ...sitting });
  return { key };
};

export const Roles = { agentFor, agentOf, fileOf, flagOf, launch, leadOf, roleOf, seatOf };
