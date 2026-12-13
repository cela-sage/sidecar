import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar profile [propose "<line>" --source "<where>" [--in <slug>]]
  profile           print the user's profile, one numbered line each, which loads into every agent
  profile propose   ask the user yes or no in your channel, or the one --in names, to add a line that opens on
                    Always, Never or Prefer, which lands on their ✅ and is refused past 4,000 characters`;

const Reply = z.object({
  text: z.string(),
  lines: z.number(),
  size: z.number(),
  cap: z.number(),
  said: z.string().optional(),
});

type Reply = z.infer<typeof Reply>;

const footOf = ({ lines, size, cap }: Reply): string =>
  `${lines} ${lines === 1 ? "line" : "lines"}, ${size} of ${cap} characters`;

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { source: { type: "string" }, in: { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) return (console.log(USAGE), 0);
  const [verb, text] = positionals;
  if (verb && (verb !== "propose" || !text || !values.source)) throw new Refusal(USAGE, 2);
  const propose = verb ? { text, source: values.source, ...(values.in ? { in: values.in } : {}) } : undefined;
  const reply = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/profile",
    body: { session: ServerCall.sessionOf(), ...(propose ? { propose } : {}) },
    reply: Reply,
    isOnce: !!propose,
  });
  if (reply.said) console.log(reply.said);
  else console.log(reply.lines ? `${reply.text}\n${footOf(reply)}` : "the profile is empty");
  return 0;
};

export const ProfileCommand = {
  run: (args: string[]): Promise<number> =>
    run(args).catch((error: unknown) => {
      if (!(error instanceof Refusal)) throw error;
      console.error(error.message);
      return error.code;
    }),
};
