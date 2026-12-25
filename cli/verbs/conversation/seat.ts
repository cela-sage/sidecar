import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ServerCall } from "../../client.ts";

const USAGE =
  "sidecar seat [<key>] prints where a conversation sits, this one by default, and sidecar seat [<key>] --team s|--domain <project-domain>|--ticket s [--agent a] moves it there, which only the user, its Domain Lead inside the domain or its Chief of Staff inside the project may, refusing an Accountable Lead or Individual Contributor outside a team and a Domain Lead or Solution Lead off a domain";

const Seated = z.object({ key: z.string(), seat: z.custom<Seat>().optional() });

const lineOf = (key: string, seat?: Seat): string => {
  if (!seat) return `${key}  no seat`;
  const { role, agent, project, domain, team, ticket } = seat;
  const where = [project, domain && `domain ${domain}`, team && `team ${team}`, ticket && `ticket ${ticket}`];
  return [key, role ?? "no role", agent, ...where].filter(Boolean).join("  ");
};

const seat = async (argv: string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      team: { type: "string" },
      domain: { type: "string" },
      ticket: { type: "string" },
      agent: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  const { help, ...place } = values;
  if (help) return (console.log(USAGE), 0);
  const [key] = positionals;
  const reply = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/seat",
    body: { session: ServerCall.sessionOf(), ...filled({ key }), ...place },
    reply: Seated,
    isOnce: true,
  });
  console.log(lineOf(reply.key, reply.seat));
  return 0;
};

const run = (argv: string[]): Promise<number> =>
  seat(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const SeatCommand = { run };
