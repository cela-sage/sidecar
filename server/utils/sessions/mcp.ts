import { execFile } from "node:child_process";
import { realpathSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type { McpAct, McpDone, McpList, McpServer, McpState } from "../../../shared/types/mcp.ts";
import { cwdOf } from "../tree/index.ts";
import { Asked } from "./asked.ts";
import { claudeBinary, sessionEnv } from "./jobs.ts";

export interface McpChange {
  key: string;
  act: McpAct;
  server: string;
}

const run = promisify(execFile);
const LISTS_MS = 60_000;
const ACTS_MS = 60_000;

const ROW = /^(.+?): (.+?)(?: \(\w+\))? - (✔|!|✘|⏸|…) ?(.*)$/;
const LOGIN_TOOL = /__(authenticate|complete_authentication)$/;
const ORDER: Record<McpState, number> = { failed: 0, auth: 1, notin: 2, off: 3, on: 4 };

const Tools = z.object({ tools: z.array(z.string()) });
const Done: z.ZodType<McpDone> = z.object({
  url: z.string().optional(),
  deny: z.string().optional(),
});

const stateOf = (mark: string): McpState => {
  if (mark === "✔") return "on";
  return mark === "!" ? "auth" : "failed";
};

const parsed = (text: string): McpServer[] =>
  text.split("\n").flatMap((line) => {
    const [, name, target, mark = "", said = ""] = ROW.exec(line.trim()) ?? [];
    if (!name || !target) return [];
    const reason = /—\s*(.*)$/.exec(said)?.[1];
    return [{ name, target, state: stateOf(mark), ...(reason ? { reason } : {}) }];
  });

const toolPrefix = (server: string): string => `mcp__${server.replace(/[^a-zA-Z0-9_-]/g, "_")}__`;

const Global = z.object({
  projects: z.record(z.string(), z.object({ disabledMcpServers: z.array(z.string()).optional() })).optional(),
});

// Claude Code keys a project's settings on its main git root, or the folder when there is none.
const projectOf = async (cwd: string): Promise<string> => {
  const { stdout } = await run("git", ["-C", cwd, "rev-parse", "--path-format=absolute", "--git-common-dir"], {
    encoding: "utf8",
  }).catch(() => ({ stdout: "" }));
  const common = stdout.trim();
  return common ? dirname(common) : realpathSync(cwd);
};

const disabledIn = async (cwd: string): Promise<string[]> => {
  const raw = readTextSafe(join(configRoot(), ".claude.json")) ?? readTextSafe(join(homedir(), ".claude.json")) ?? "{}";
  const projects = Global.safeParse(JSON.parse(raw)).data?.projects;
  return projects?.[await projectOf(cwd)]?.disabledMcpServers ?? [];
};

const stateIn = (server: McpServer, tools: string[]): McpState => {
  const own = tools.filter((tool) => tool.startsWith(toolPrefix(server.name)));
  if (own.some((tool) => !LOGIN_TOOL.test(tool))) return "on";
  if (own.length) return "auth";
  return server.state === "failed" ? "failed" : "notin";
};

const list = async (key: string): Promise<McpList> => {
  const asked = await Asked.session({ key, name: "sidecar-mcp-tools", schema: Tools });
  if (!asked.isReached) return { state: "offline" };
  if (!asked.answer) return { state: "older" };
  const cwd = cwdOf(key) ?? homedir();
  const { stdout } = await run(claudeBinary(), ["mcp", "list"], {
    cwd,
    encoding: "utf8",
    env: sessionEnv(),
    timeout: LISTS_MS,
  });
  const { tools } = asked.answer;
  const disabled = new Set(await disabledIn(cwd));
  const servers = parsed(stdout).map((server): McpServer => ({
    ...server,
    state: disabled.has(server.name) ? "off" : stateIn(server, tools),
  }));
  return { state: "read", servers: servers.toSorted((a, b) => ORDER[a.state] - ORDER[b.state]) };
};

const change = async ({ key, act, server }: McpChange): Promise<McpDone> => {
  const args = JSON.stringify({ act, server, tool: `${toolPrefix(server)}authenticate` });
  const { answer } = await Asked.session({ key, name: "sidecar-mcp-act", args, schema: Done, waitsMs: ACTS_MS });
  return answer ?? { deny: "This conversation did not answer" };
};

export const Mcp = { change, list };
