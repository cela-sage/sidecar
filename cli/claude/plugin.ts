import { readFileSync } from "node:fs";
import z from "zod";
import { LayerLevel } from "../../lib/sidecar/layers.ts";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { Json } from "../../lib/json.ts";
import { ServerCall } from "../client.ts";

const USAGE =
  "usage: sidecar claude plugin config | sidecar claude plugin heard turn|message < text | sidecar claude plugin review < step | sidecar claude plugin layer project|domain|team < a SessionStart payload";

const Kind = z.enum(["turn", "message"]);
const Slugs = z.object({ slugs: z.array(z.string()) });
const Asked = z.object({ cwd: z.string(), step: z.looseObject({ event: z.string() }) });
const Reviewed = z.object({ consumed: z.boolean(), tells: z.array(z.string()), toasts: z.array(z.string()) });

const Started = z.object({ session_id: z.string(), transcript_path: z.string(), cwd: z.string(), source: z.string() });
const Layered = z.object({ text: z.string().optional() });
const Level = z.enum(LayerLevel);

const FORWARD = ["heard", "review"];

// What the mod forwards here, so a new or retired event ships with the CLI and the mod never changes for it.
const config = (): number => {
  console.log(JSON.stringify({ forward: FORWARD }));
  return 0;
};

const heard = async (kind: string): Promise<number> => {
  const read = Kind.safeParse(kind);
  if (!read.success) throw new Refusal("heard is turn or message", 2);
  const body = { session: ServerCall.sessionOf(), kind: read.data, text: readFileSync(0, "utf8") };
  const { slugs } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/lane/heard",
    body,
    reply: Slugs,
    isOnce: true,
  });
  if (slugs.length) console.log(`in the history of ${slugs.join(", ")}`);
  return 0;
};

const review = async (): Promise<number> => {
  const read = Asked.safeParse(Json.of(readFileSync(0, "utf8")));
  if (!read.success) throw new Refusal("review reads {cwd, step} as JSON on stdin", 2);
  const body = { session: ServerCall.sessionOf(), ...read.data };
  const isOnce = read.data.step.event === "act";
  const reply = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/review",
    body,
    reply: Reviewed,
    isOnce,
  });
  console.log(JSON.stringify(reply));
  return 0;
};

// The server picks the layers, because the seat that names the project, domain and team is in its database.
const layer = async (given: string): Promise<number> => {
  const level = Level.safeParse(given);
  const started = Started.safeParse(Json.of(readFileSync(0, "utf8")));
  if (!level.success || !started.success)
    throw new Refusal("layer is project, domain or team, with a SessionStart payload on stdin", 2);
  const { session_id: session, transcript_path: transcript, cwd, source } = started.data;
  const { text } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/layer",
    body: { session, level: level.data, transcript, cwd, source },
    reply: Layered,
  });
  if (text) console.log(text);
  return 0;
};

const EVENTS: Record<string, (args: string[]) => number | Promise<number>> = {
  config,
  layer: ([level = ""]) => layer(level),
  heard: ([kind = ""]) => heard(kind),
  review,
};

const plugin = async ([lane, event = "", ...args]: string[]): Promise<number> => {
  const run = lane === "plugin" && Object.hasOwn(EVENTS, event) ? EVENTS[event] : undefined;
  if (!run) throw new Refusal(USAGE, 2);
  return run(args);
};

const run = (args: string[]): Promise<number> =>
  plugin(args).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const ClaudeCommand = { run };
