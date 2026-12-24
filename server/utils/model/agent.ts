import { execFile, spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { createInterface } from "node:readline";
import { promisify } from "node:util";
import z from "zod";
import { Host } from "../../../lib/claude.ts";
import { Json } from "../../../lib/json.ts";
import { FreeWork } from "../board/free-work.ts";

const execFileAsync = promisify(execFile);

const TIMEOUT_MS = 60_000;

export interface AgentRun {
  prompt: string;
  system: string;
  addDirs?: string[];
  cwd?: string;
  effort?: string;
  maxTurns?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
  tools?: string[];
}

export interface AgentTalk extends AgentRun {
  resume?: string;
}

export interface AgentShaped<T> extends AgentRun {
  shape: z.ZodType<T>;
}

export interface AgentReply {
  text: string;
  session?: string;
  used?: number;
}

type Asked = AgentTalk & { model: string; keeps?: boolean; schema?: string };

const Usage = z.object({
  input_tokens: z.number().optional(),
  output_tokens: z.number().optional(),
  cache_read_input_tokens: z.number().optional(),
  cache_creation_input_tokens: z.number().optional(),
});
type Usage = z.infer<typeof Usage>;

const Result = z.object({
  type: z.string().optional(),
  subtype: z.string().optional(),
  is_error: z.boolean().optional(),
  result: z.unknown().optional(),
  structured_output: z.unknown().optional(),
  session_id: z.string().optional(),
  usage: Usage.extend({ iterations: z.array(Usage).optional() }).optional(),
});
type Result = z.infer<typeof Result>;
const Printed = z.union([Result, z.array(Result)]);
type Failure = Error & { code?: unknown; killed?: boolean; stderr?: string; stdout?: string };

// With no setting sources the CLI prints every event as an array, so the answer is its result event.
const resultOf = (stdout: string): Result => {
  const value = Json.of(stdout);
  const parsed = Printed.safeParse(value);
  if (!parsed.success) {
    if (value) console.error("[agent] Claude Code printed a result that does not parse", z.prettifyError(parsed.error));
    return {};
  }
  const { data } = parsed;
  return (Array.isArray(data) ? data.findLast((event) => event.type === "result") : data) ?? {};
};

// Safe mode and not --bare, which skips the keychain and so needs an API key: the blank run stays on Claude Code's own login.
const flagsOf = ({
  model,
  system,
  addDirs = [],
  effort,
  maxTurns,
  tools = [],
  keeps = false,
  resume,
  schema,
}: Asked): string[] => [
  "-p",
  "--safe-mode",
  "--model",
  model,
  ...(effort ? ["--effort", effort] : []),
  "--tools",
  tools.join(","),
  ...(maxTurns ? ["--max-turns", String(maxTurns)] : []),
  ...addDirs.flatMap((dir) => ["--add-dir", dir]),
  "--setting-sources",
  "",
  "--disable-slash-commands",
  ...(keeps ? [] : ["--no-session-persistence"]),
  ...(resume ? ["--resume", resume] : []),
  ...(schema ? ["--json-schema", schema] : []),
  "--strict-mcp-config",
  "--settings",
  JSON.stringify({ disableAllHooks: true }),
  "--system-prompt",
  system,
];

// An older Claude Code rejects a flag on stderr and prints no result event at all.
const failureOf = (reply: Result, stderr: string): string =>
  (typeof reply.result === "string" ? reply.result : stderr.trim().split("\n").at(-1)) || "Claude Code gave no answer";

// A failed run still prints its result event, which carries the reason, such as not being logged in.
const print = async (input: Asked): Promise<Result & { result: string }> => {
  const { prompt, cwd = tmpdir(), maxTurns, signal, timeoutMs = TIMEOUT_MS } = input;
  const pending = execFileAsync(Host.binary(), [...flagsOf(input), "--output-format", "json"], {
    cwd,
    maxBuffer: 16 * 1024 * 1024,
    signal,
    timeout: timeoutMs,
  });
  pending.child.stdin?.end(prompt);
  const { stderr, stdout } = await pending.catch((error: Failure) => {
    if (signal?.aborted) throw new Error("Cancelled before Claude answered");
    if (error.code === "ENOENT") throw new Error("Claude Code is not installed");
    if (error.killed) throw new Error(`Claude Code took longer than ${timeoutMs / 1000}s`);
    return { stderr: error.stderr ?? "", stdout: error.stdout ?? "" };
  });
  const reply = resultOf(stdout);
  if (reply.subtype === "error_max_turns") throw new Error(`Claude stopped after ${maxTurns} turns without an answer`);
  if (reply.is_error || typeof reply.result !== "string") throw new Error(failureOf(reply, stderr));
  return { ...reply, result: reply.result };
};

const run = async (input: AgentRun & { model: string }): Promise<string> => (await print(input)).result;

// Claude Code validates the schema against draft-07 and refuses zod's default 2020-12.
const shaped = async <T>({ shape, ...input }: AgentShaped<T> & { model: string }): Promise<T> => {
  const reply = await print({ ...input, schema: JSON.stringify(z.toJSONSchema(shape, { target: "draft-07" })) });
  const parsed = shape.safeParse(reply.structured_output);
  if (!parsed.success) throw new Error(`Claude answered outside the shape asked: ${z.prettifyError(parsed.error)}`);
  return parsed.data;
};

// A run sums its requests in usage, so the context it holds is what its last request read and wrote.
const usedOf = ({ usage }: Result): number => {
  const last = usage?.iterations?.at(-1) ?? usage;
  return (
    (last?.input_tokens ?? 0) +
    (last?.cache_read_input_tokens ?? 0) +
    (last?.cache_creation_input_tokens ?? 0) +
    (last?.output_tokens ?? 0)
  );
};

const talk = async (input: Asked): Promise<AgentReply> => {
  const reply = await print({ ...input, keeps: true });
  const used = usedOf(reply);
  return {
    text: reply.result,
    ...(reply.session_id ? { session: reply.session_id } : {}),
    ...(used ? { used } : {}),
  };
};

const StreamEvent = z.object({
  type: z.string().optional(),
  is_error: z.boolean().optional(),
  result: z.unknown().optional(),
  event: z.object({ delta: z.object({ text: z.string().optional() }).optional() }).optional(),
});

export interface AgentStream extends AgentRun {
  onLine: (line: string) => void;
}

const stream = async ({ onLine, ...input }: AgentStream & { model: string }): Promise<void> => {
  const { prompt, cwd = tmpdir(), signal, timeoutMs = TIMEOUT_MS } = input;
  const flags = [...flagsOf(input), "--output-format", "stream-json", "--verbose", "--include-partial-messages"];
  const child = spawn(Host.binary(), flags, { cwd, signal, timeout: timeoutMs, stdio: ["pipe", "pipe", "pipe"] });
  child.stdin.end(prompt);
  let held = "";
  let failure: string | undefined;
  let errors = "";
  const land = (delta: string): void => {
    held += delta;
    const lines = held.split("\n");
    held = lines.pop() ?? "";
    for (const line of lines) if (line.trim()) onLine(line.trim());
  };
  const closed = new Promise<number | undefined>((settle) => {
    child.on("error", (error) => {
      failure ??= error.message;
      settle(1);
    });
    child.on("close", (code) => settle(code ?? undefined));
  });
  child.stderr.on("data", (chunk: Buffer) => (errors += chunk.toString()));
  for await (const raw of createInterface({ input: child.stdout })) {
    const parsed = StreamEvent.safeParse(JSON.parse(raw));
    if (!parsed.success) continue;
    const { type, is_error: isError, result, event } = parsed.data;
    if (event?.delta?.text) land(event.delta.text);
    if (type === "result" && isError) failure = typeof result === "string" ? result : "Claude Code gave no answer";
  }
  const code = await closed;
  if (held.trim()) onLine(held.trim());
  if (signal?.aborted) throw new Error("Cancelled before Claude answered");
  if (failure) throw new Error(failure);
  if (code) throw new Error(errors.trim().split("\n").at(-1) || `Claude Code stopped with ${code}`);
};

export const Agent = {
  haiku: (input: AgentRun): Promise<string> => {
    FreeWork.add(FreeWork.JOBS);
    return run({ effort: "medium", ...input, model: "haiku" });
  },
  haikuShaped: <T>(input: AgentShaped<T>): Promise<T> => {
    FreeWork.add(FreeWork.JOBS);
    return shaped({ effort: "medium", ...input, model: "haiku" });
  },
  sonnet: (input: AgentRun): Promise<string> => run({ ...input, model: "sonnet" }),
  sonnetLines: (input: AgentStream): Promise<void> => stream({ ...input, model: "sonnet" }),
  sonnetShaped: <T>(input: AgentShaped<T>): Promise<T> => shaped({ ...input, model: "sonnet" }),
  talk: (input: AgentTalk & { model: string }): Promise<AgentReply> => talk(input),
  opus: (input: AgentRun): Promise<string> => run({ ...input, model: "opus" }),
  opusLines: (input: AgentStream): Promise<void> => stream({ ...input, model: "opus" }),
};
