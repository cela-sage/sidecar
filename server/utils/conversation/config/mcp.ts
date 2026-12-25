import { execFile } from "node:child_process";
import { homedir } from "node:os";
import { promisify } from "node:util";
import z from "zod";
import type { McpAct, McpDone, McpList, McpServer, McpState } from "../../../../shared/types/conversation/mcp.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { cwdOf } from "../../file/tree.ts";
import { Asked } from "../../question/record.ts";
import { Host } from "../../../../lib/claude.ts";

export interface McpChange {
  key: string;
  act: McpAct;
  server: string;
}

const run = promisify(execFile);
const LISTS_MS = 60_000;
const ACTS_MS = 60_000;

const ROW = /^(.+?): (.+?)(?: \(\w+\))? - (\S+) ?(.*)$/;
const MARKS: Partial<Record<string, McpState>> = { "✔": "on", "!": "auth", "⊘": "off" };
const LOGIN_TOOL = /__(authenticate|complete_authentication)$/;
const ORDER: Record<McpState, number> = { failed: 0, auth: 1, notin: 2, on: 3, off: 4 };

const Tools = z.object({ tools: z.array(z.string()) });
const Done: z.ZodType<McpDone> = z.object({
  url: z.string().optional(),
  deny: z.string().optional(),
});

const parsed = (text: string): McpServer[] =>
  text.split("\n").flatMap((line) => {
    const [, name, target, mark = "", said = ""] = ROW.exec(line.trim()) ?? [];
    if (!name || !target) return [];
    const reason = /—\s*(.*)$/.exec(said)?.[1];
    return [{ name, target, state: MARKS[mark] ?? "failed", ...filled({ reason }) }];
  });

const toolPrefix = (server: string): string => `mcp__${server.replace(/[^a-zA-Z0-9_-]/g, "_")}__`;

const stateIn = (server: McpServer, tools: string[]): McpState => {
  if (server.state === "off") return "off";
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
  const { stdout } = await run(Host.binary(), ["mcp", "list"], {
    cwd,
    encoding: "utf8",
    env: Host.env(),
    timeout: LISTS_MS,
  });
  const { tools } = asked.answer;
  const servers = parsed(stdout).map((server): McpServer => ({ ...server, state: stateIn(server, tools) }));
  return { state: "read", servers: servers.toSorted((a, b) => ORDER[a.state] - ORDER[b.state]) };
};

const change = async ({ key, act, server }: McpChange): Promise<McpDone> => {
  const args = JSON.stringify({ act, server, tool: `${toolPrefix(server)}authenticate` });
  const { answer } = await Asked.session({ key, name: "sidecar-mcp-act", args, schema: Done, waitsMs: ACTS_MS });
  return answer ?? { deny: "This conversation did not answer" };
};

export const Mcp = { change, list };
