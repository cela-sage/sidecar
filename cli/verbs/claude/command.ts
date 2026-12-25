import { readFileSync } from "node:fs";
import z from "zod";
import { LayerLevel } from "../../../lib/rule/layers.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Json } from "../../../lib/json.ts";
import { ServerCall } from "../../client.ts";
import { TitleHook } from "./title.ts";

const USAGE =
  "usage: sidecar claude plugin config | sidecar claude plugin heard turn|message < text | sidecar claude plugin review < step | sidecar claude plugin layer project|domain|team|agent|profile < a SessionStart payload | sidecar claude plugin note < a UserPromptSubmit payload | sidecar claude plugin title < a Stop payload";

const Kind = z.enum(["turn", "message"]);
const Slugs = z.object({ slugs: z.array(z.string()) });
const Asked = z.object({ cwd: z.string(), step: z.looseObject({ event: z.string() }) });
const Reviewed = z.object({ consumed: z.boolean(), tells: z.array(z.string()), toasts: z.array(z.string()) });

const Started = z.object({ session_id: z.string(), transcript_path: z.string(), cwd: z.string(), source: z.string() });
const Layered = z.object({ text: z.string().optional() });
const Prompted = z.object({ session_id: z.string().min(8) });
const Noted = z.object({ texts: z.array(z.string()).default([]), seen: z.array(z.looseObject({})).optional() });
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

const layer = async (given: string): Promise<number> => {
  const level = Level.safeParse(given);
  const started = Started.safeParse(Json.of(readFileSync(0, "utf8")));
  if (!level.success || !started.success)
    throw new Refusal("layer is project, domain, team, agent or profile, with a SessionStart payload on stdin", 2);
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

// A prompt never waits on Sidecar, so a note that fails is dropped here and asked for again on the next prompt.
const note = async (): Promise<number> => {
  const prompted = Prompted.safeParse(Json.of(readFileSync(0, "utf8")));
  if (!prompted.success) return 0;
  const path = `/api/sessions/${prompted.data.session_id.slice(0, 8)}/seat-file`;
  const ask = { address: ServerCall.loopback, path, reply: Noted };
  const { texts, seen } = await ServerCall.post({ ...ask, body: {} }).catch(() => ({ texts: [], seen: undefined }));
  if (!texts.length) return 0;
  await new Promise<void>((done) => process.stdout.write(`${texts.join("\n\n")}\n`, () => done()));
  await ServerCall.post({ ...ask, body: { seen } }).catch(() => undefined);
  return 0;
};

const EVENTS: Record<string, (args: string[]) => number | Promise<number>> = {
  config,
  layer: ([level = ""]) => layer(level),
  note,
  title: () => TitleHook.run(),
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
