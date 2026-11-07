import { readFileSync } from "node:fs";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

const USAGE = "usage: sidecar claude plugin config | sidecar claude plugin heard turn|message < text";

const Kind = z.enum(["turn", "message"]);
const Slugs = z.object({ slugs: z.array(z.string()) });

// What the mod forwards here, so a new or retired event ships with the CLI and the mod never changes for it.
const config = (): number => {
  console.log(JSON.stringify({ forward: ["heard"] }));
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

const EVENTS: Record<string, (args: string[]) => number | Promise<number>> = {
  config,
  heard: ([kind = ""]) => heard(kind),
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
