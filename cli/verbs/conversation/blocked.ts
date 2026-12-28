import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { plural } from "../../../shared/utils/text.ts";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";

const USAGE = `usage: sidecar blocked | sidecar blocked drop [<n>...]
  blocked            list your calls that auto mode stopped and that the user has yet to answer
  blocked drop <n>   take one back that you no longer need, which clears its notification`;

const Reply = z.object({ calls: z.array(z.string()) });
const Numbers = z.array(z.coerce.number().int().min(1));

const drop = async (given: string[]): Promise<number> => {
  const numbers = Numbers.safeParse(given);
  if (!numbers.success) throw new Refusal(USAGE, 2);
  const { calls } = await ServerCall.ask({
    path: "blocked",
    body: { drop: numbers.data },
    reply: Reply,
    isOnce: true,
  });
  console.log(`took back ${plural(calls.length, "call")}:\n${calls.join("\n")}`);
  return 0;
};

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { switches: ["help"] });
  if (values.help) return (console.log(USAGE), 0);
  const [verb, ...given] = positionals;
  if (verb === "drop") return drop(given);
  if (verb) throw new Refusal(USAGE, 2);
  const { calls } = await ServerCall.ask({ path: "blocked", reply: Reply });
  console.log(calls.map((call, at) => `${at + 1}  ${call}`).join("\n") || "no call of yours waits for an answer");
  return 0;
};

export const BlockedCommand = { run };
