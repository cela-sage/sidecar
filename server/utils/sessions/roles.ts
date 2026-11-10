import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { configRoot, Sidecar } from "../../../lib/sidecar/paths.ts";
import type { LeadRole, Project, Role } from "../../../shared/types/task.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Domains } from "../tasks/domains.ts";
import { keyOf } from "./paths.ts";
import { liveEntries } from "./registry.ts";
import { Spawns } from "./spawns.ts";
import { Host } from "../../../lib/host/index.ts";

export interface Launch {
  agent?: string;
  cwd: string;
  prompt: string;
  by: string;
  name?: string;
  model?: string;
  effort?: string;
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
const fileOf = (role: Role): string | undefined =>
  [configRoot(), Sidecar.root()]
    .map((folder) => join(folder, "agents", `${agentOf(role)}.md`))
    .find((path) => existsSync(path));

const roleOf = (agent?: string): LeadRole => {
  const seats: LeadRole[] = ["AL", "SL", "IC"];
  return seats.find((seat) => agentOf(seat) === agent) ?? "IC";
};

const leadOf = (project: Project, domain?: string): { key: string; name: string } | undefined => {
  const words = Domains.wordsOf(project.key);
  const [entry] = liveEntries()
    .filter((one) => {
      const title = one.name ? Titles.parse(one.name) : undefined;
      if (title?.role !== "DL" || title.token !== project.token) return false;
      const named = Titles.wordAfterRole(title) ?? "";
      return !domain || named === domain || !words.includes(named);
    })
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  return entry?.name ? { key: keyOf(entry.id), name: entry.name } : undefined;
};

// The "--" keeps a prompt that opens with a dash, such as a bullet list, from reading as an option.
const launch = async ({ agent, cwd, prompt, by, name, model, effort }: Launch): Promise<Launched> => {
  if (!existsSync(cwd)) return { failed: `the folder ${cwd} does not exist` };
  const args = [
    "--bg",
    ...(agent ? ["--agent", agent] : []),
    ...(name ? ["--name", name] : []),
    ...(model ? ["--model", model] : []),
    ...(effort ? ["--effort", effort] : []),
    "--",
    prompt,
  ];
  const ran = await run(Host.binary(), args, { cwd, env: Host.env(), timeout: START_MS }).catch(
    (error: Error & { stderr?: string }) => ({ failed: (error.stderr || error.message).trim() }),
  );
  if ("failed" in ran) return ran;
  const [key] = ran.stdout.replace(/\x1b\[[0-9;]*m/g, "").match(/\b[0-9a-f]{8}\b/) ?? [];
  if (!key) return {};
  Spawns.record({ key, by });
  return { key };
};

export const Roles = { agentOf, fileOf, launch, leadOf, roleOf };
