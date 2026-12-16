import type { EngineInterface } from "claude-code";

import { tell } from "../tell";

interface McpAsk {
  act: "reconnect" | "disable" | "enable" | "login";
  server: string;
  tool: `mcp__${string}__${string}`;
}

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

export async function tellMcpTools($: EngineInterface, api: string, args: string): Promise<void> {
  const tools = await $.tool.list();
  await tell($, api, "answer", { id: args, tools: tools.filter((one) => one.mcp).map((one) => one.name) });
}

export async function actOnMcp($: EngineInterface, api: string, args: string): Promise<void> {
  const { id, body } = askOf(args);
  const { act, server, tool } = JSON.parse(body) as McpAsk;
  const answer = await (async () => {
    if (act !== "login") {
      await $.command.run({ command: "mcp", args: `${act} ${server}` });
      return {};
    }
    const called = await $.tool.call({ tool });
    return called.deny ? { deny: called.deny } : { url: urlIn(called.result) };
  })().catch((error: unknown) => ({ deny: reasonOf(error, `/mcp ${act} did not run`) }));
  await tell($, api, "answer", { id, ...answer });
}

export async function stopTask($: EngineInterface, api: string, args: string): Promise<void> {
  const { id, body: task_id } = askOf(args);
  const answer = await $.tool
    .call({ tool: "TaskStop", task_id })
    .then((called) => (called.deny ? { deny: called.deny } : {}))
    .catch((error: unknown) => ({ deny: reasonOf(error, "It did not stop") }));
  await tell($, api, "answer", { id, ...answer });
}
