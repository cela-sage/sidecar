import { Server } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { MessageTold } from "../../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../../shared/utils/conversation/message/tool.ts";
import { Moments } from "./moments/index.ts";

const [name] = process.argv.slice(2);
const jobs = Object.values(Moments)
  .flat()
  .find((moment) => moment.name === name)?.jobs;

const TOOLS = [
  { name: MessageTool.NAME, description: MessageTold.DESCRIPTION, inputSchema: MessageTold.INPUT },
  ...Object.entries(jobs ?? {}).map(([job, { does }]) => ({
    name: job,
    description: does,
    inputSchema: { type: "object" as const },
  })),
];

const answerOf = (tool: string): string =>
  tool === MessageTool.NAME ? "Sent" : (jobs?.[tool]?.answer ?? "No such tool");

serveStdio(() => {
  const server = new Server({ name: "sidecar", version: "1.0.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler("tools/list", () => ({ tools: TOOLS }));
  server.setRequestHandler("tools/call", ({ params }) => ({
    content: [{ type: "text", text: answerOf(params.name) }],
  }));
  return server;
});
