import type { EngineInterface } from "claude-code";

import { tell } from "../tell";

interface McpAsk {
  act: "reconnect" | "disable" | "enable" | "login";
  server: string;
  tool: `mcp__${string}__${string}`;
}

const isAct = (value: unknown): value is McpAsk["act"] =>
  value === "reconnect" || value === "disable" || value === "enable" || value === "login";

const isMcpAsk = (value: unknown): value is McpAsk =>
  !!value &&
  typeof value === "object" &&
  "act" in value &&
  isAct(value.act) &&
  "server" in value &&
  typeof value.server === "string" &&
  "tool" in value &&
  typeof value.tool === "string" &&
  value.tool.startsWith("mcp__");

const askOf = (args: string): { id: string; body: string } => {
  const [, id = "", body = ""] = /^(\S+) ?([\s\S]*)$/.exec(args) ?? [];
  return { id, body };
};

const urlIn = (result: unknown): string | undefined => {
  return typeof result === "object" && result && "authUrl" in result ? String(result.authUrl) : undefined;
};

const reasonOf = (error: unknown, fallback: string): string => {
  return error instanceof Error ? error.message : fallback;
};

export async function tellMcpTools($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> {
  const tools = await $.tool.list();
  await tell($, {
    api,
    path: "answer",
    body: { id: args, tools: tools.filter((one) => one.mcp).map((one) => one.name) },
  });
}

export async function actOnMcp($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> {
  const { id, body } = askOf(args);
  const parsed: unknown = JSON.parse(body);
  if (!isMcpAsk(parsed)) return tell($, { api, path: "answer", body: { id, deny: "The ask was not a tool call" } });
  const { act, server, tool } = parsed;
  const answer = await (async () => {
    if (act !== "login") {
      await $.command.run({ command: "mcp", args: `${act} ${server}` });
      return {};
    }
    const called = await $.tool.call({ tool });
    return called.deny ? { deny: called.deny } : { url: urlIn(called.result) };
  })().catch((error: unknown) => ({ deny: reasonOf(error, `/mcp ${act} did not run`) }));
  await tell($, { api, path: "answer", body: { id, ...answer } });
}

export async function stopTask($: EngineInterface, { api, args }: { api: string; args: string }): Promise<void> {
  const { id, body: task_id } = askOf(args);
  const answer = await (async () => {
    try {
      const called = await $.tool.call({ tool: "TaskStop", task_id });
      return called.deny ? { deny: called.deny } : {};
    } catch (error: unknown) {
      return { deny: reasonOf(error, "It did not stop") };
    }
  })();
  await tell($, { api, path: "answer", body: { id, ...answer } });
}
