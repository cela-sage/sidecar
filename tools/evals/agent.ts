import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import z from "zod";
import { Host } from "../../lib/claude.ts";
import { Json } from "../../lib/json.ts";
import { failureText } from "../../lib/text.ts";
import { ChannelTool } from "../../shared/utils/channel/tool.ts";
import { AgentMessages } from "../../shared/utils/conversation/message/call.ts";
import { MessageTool } from "../../shared/utils/conversation/message/tool.ts";
import type { Moment, Texted } from "./moment.ts";
import { Prompt } from "./prompt.ts";

const TIMEOUT_MS = 5 * 60_000;
const SERVER = join(import.meta.dirname, "server.ts");

export type Act =
  | { kind: "posted"; texted: Texted }
  | { kind: "texted"; texted: Texted }
  | { kind: "worked"; tool: string }
  | { kind: "wrote"; text: string };

export interface Turn {
  acts: Act[];
  isAsked: boolean;
  trace: string;
}

const Block = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string() }),
  z.object({ type: z.literal("tool_use"), name: z.string(), input: z.unknown() }),
]);
const Said = z.object({ type: z.literal("assistant"), message: z.object({ content: z.array(z.unknown()) }) });
const Prompted = z.object({
  type: z.literal("user"),
  message: z.object({ content: z.union([z.string(), z.array(z.object({ type: z.string() }))]) }),
});
const Ended = z.object({ type: z.literal("result"), is_error: z.boolean(), result: z.string().optional() });
const Posted = z.object({ text: z.string().optional() });
const Reacted = z.object({ react: z.array(z.string()).default([]) });

const textedOf = (input: unknown): Texted => ({
  ...AgentMessages.of(MessageTool.ID, input),
  react: Reacted.safeParse(input).data?.react ?? [],
});

const actOf = (given: unknown): Act[] => {
  const block = Block.safeParse(given).data;
  if (!block) return [];
  if (block.type === "text") return block.text.trim() ? [{ kind: "wrote", text: block.text.trim() }] : [];
  if (block.name === MessageTool.ID) return [{ kind: "texted", texted: textedOf(block.input) }];
  if (block.name === ChannelTool.POST.ID) return [{ kind: "posted", texted: Posted.safeParse(block.input).data ?? {} }];
  return [{ kind: "worked", tool: block.name }];
};

// After a turn that closes on a message, Claude Code asks for words nobody reads in Sidecar, so the turn ends before that.
const isAsked = (event: unknown): boolean => {
  const content = Prompted.safeParse(event).data?.message.content ?? [];
  return typeof content === "string" || (content.length > 0 && content.every(({ type }) => type === "text"));
};

const flagsOf = (moment: Moment, folder: string): string[] => {
  const { model, effort, role } = Prompt.seatOf(moment);
  const hooks = Prompt.startOf(moment).map((text, at) => {
    const path = join(folder, `start-${at}.md`);
    writeFileSync(path, text);
    return { type: "command", command: `cat "${path}"` };
  });
  const server = { command: process.execPath, args: [SERVER, moment.name] };
  return [
    "-p",
    ...["--model", model, "--effort", effort],
    ...["--tools", "", "--allowedTools", "mcp__sidecar"],
    ...["--strict-mcp-config", "--mcp-config", JSON.stringify({ mcpServers: { sidecar: server } })],
    ...["--setting-sources", "", "--settings", JSON.stringify({ hooks: { SessionStart: [{ hooks }] } })],
    ...["--disable-slash-commands", "--no-session-persistence"],
    ...["--output-format", "stream-json", "--verbose"],
    ...["--system-prompt", role],
  ];
};

const print = async (moment: Moment, folder: string): Promise<string> => {
  const options = { cwd: folder, input: moment.heard, timeoutMs: TIMEOUT_MS };
  const { stdout } = await Host.run(flagsOf(moment, folder), options).catch((error: Error & { stdout?: string }) => {
    if (error.stdout) return { stdout: error.stdout };
    throw new Error(failureText(error));
  });
  return stdout;
};

export const answer = async (moment: Moment): Promise<Turn> => {
  const folder = mkdtempSync(join(tmpdir(), "sidecar-evals-"));
  const trace = await print(moment, folder).finally(() => rmSync(folder, { recursive: true, force: true }));
  const events = trace.split("\n").map(Json.of);
  const ended = events.flatMap((event) => Ended.safeParse(event).data ?? []).at(-1);
  if (!ended || ended.is_error) throw new Error(ended?.result ?? "Claude Code stopped before the turn ended");
  const asked = events.findIndex(isAsked);
  const own = asked < 0 ? events : events.slice(0, asked);
  const acts = own.flatMap((event) => Said.safeParse(event).data?.message.content ?? []).flatMap(actOf);
  return { acts, isAsked: asked >= 0, trace };
};
