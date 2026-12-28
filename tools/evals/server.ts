import { Server } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import z from "zod";
import { ChannelTold } from "../../shared/utils/channel/told.ts";
import { ChannelTool } from "../../shared/utils/channel/tool.ts";
import { MessageTold } from "../../shared/utils/conversation/message/told.ts";
import { MessageTool } from "../../shared/utils/conversation/message/tool.ts";
import { Handles } from "../../shared/utils/handles.ts";
import { Moments } from "./moments/index.ts";

const [name] = process.argv.slice(2);
const { jobs, channel = "Nothing new." } =
  Object.values(Moments)
    .flat()
    .find((moment) => moment.name === name) ?? {};

const TOOLS = [
  { name: MessageTool.NAME, description: MessageTold.DESCRIPTION, inputSchema: MessageTold.INPUT },
  { name: ChannelTool.POST.NAME, description: ChannelTold.POST.DESCRIPTION, inputSchema: ChannelTold.POST.INPUT },
  { name: ChannelTool.READ.NAME, description: ChannelTold.READ.DESCRIPTION, inputSchema: ChannelTold.READ.INPUT },
  ...Object.entries(jobs ?? {}).map(([job, { does }]) => ({
    name: job,
    description: does,
    inputSchema: { type: "object" as const },
  })),
];

const Post = z.object({ text: z.string().default("") });

// An agent told that its @ reached nobody posts again, which no chat here is about.
const posted = (post: unknown): string => {
  const names = Handles.of(Post.parse(post).text).map(({ word }) => word);
  return `posted, ${names.length ? `notified ${names.join(", ")}` : "and it notified no one, since it has no @"}`;
};

const ANSWERS: Partial<Record<string, (input: unknown) => string>> = {
  [MessageTool.NAME]: () => "Sent",
  [ChannelTool.POST.NAME]: posted,
  [ChannelTool.READ.NAME]: () => channel,
};

const answerOf = (tool: string, input: unknown): string =>
  ANSWERS[tool]?.(input) ?? jobs?.[tool]?.answer ?? "No such tool";

serveStdio(() => {
  const server = new Server({ name: "sidecar", version: "1.0.0" }, { capabilities: { tools: {} } });
  server.setRequestHandler("tools/list", () => ({ tools: TOOLS }));
  server.setRequestHandler("tools/call", ({ params }) => ({
    content: [{ type: "text", text: answerOf(params.name, params.arguments) }],
  }));
  return server;
});
