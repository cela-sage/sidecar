import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { ServerCall } from "../../client.ts";
import { filled } from "../../../shared/utils/filled.ts";

const USAGE = `usage: sidecar profile [propose "<line>" --source "<where>" [--in <slug>] | drop <n> --reason "<why>"]
  profile           print the user's profile, one numbered line each, which loads into every agent
  profile propose   ask the user yes or no in your channel, or the one --in names, to add a line that opens on
                    Always, Never or Prefer, which lands on their ✅ and is refused past 4,000 characters;
                    from the user's own terminal it lands at once
  profile drop <n>  take line n out, from the user's own terminal only, and the profile's history keeps it with the reason`;

const Reply = z.object({
  text: z.string(),
  lines: z.number(),
  size: z.number(),
  cap: z.number(),
  said: z.string().optional(),
});

type Reply = z.infer<typeof Reply>;

const Line = z.coerce.number().int().min(1);

interface Asked {
  propose?: { text: string; source: string; in?: string };
  drop?: { n: number; reason: string };
}

const footOf = ({ lines, size, cap }: Reply): string =>
  `${lines} ${lines === 1 ? "line" : "lines"}, ${size} of ${cap} characters`;

const askedOf = (args: string[]): Asked | "help" | undefined => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      source: { type: "string" },
      in: { type: "string" },
      reason: { type: "string" },
      help: { type: "boolean" },
    },
  });
  if (values.help) return "help";
  const [verb, given] = positionals;
  if (!verb) return {};
  if (verb === "propose" && given && values.source)
    return { propose: { text: given, source: values.source, ...filled({ in: values.in }) } };
  const n = Line.safeParse(given);
  return verb === "drop" && n.success && values.reason ? { drop: { n: n.data, reason: values.reason } } : undefined;
};

const run = async (args: string[]): Promise<number> => {
  const asked = askedOf(args);
  if (asked === "help") return (console.log(USAGE), 0);
  if (!asked) throw new Refusal(USAGE, 2);
  const reply = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/profile",
    body: { session: ServerCall.sessionOf(), ...asked },
    reply: Reply,
    isOnce: !!(asked.propose ?? asked.drop),
  });
  if (asked.drop) console.log(`dropped line ${asked.drop.n}, ${footOf(reply)}`);
  else if (reply.said) console.log(reply.said);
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
