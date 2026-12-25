import z from "zod";
import { Args } from "../../args.ts";
import { ServerCall } from "../../client.ts";
import { filled } from "../../../shared/utils/filled.ts";

const USAGE = `usage: sidecar soul [<key>] --from <file|->
  write this conversation's personality, or the one at <key>, from a file or stdin with -,
  which keeps the old text in the person's history and tells the user both`;

const Written = z.object({ detail: z.object({ name: z.string(), now: z.string() }) });

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["from"] });
  const [key] = positionals;
  if (!values.from) return (console.log(USAGE), 0);
  const text = Args.textOf(values.from).trim();
  const { detail } = await ServerCall.ask({
    path: "soul",
    body: { text, ...filled({ key }) },
    reply: Written,
    isOnce: true,
  });
  console.log(`saved ${detail.name}'s personality, ${detail.now.length} characters`);
  return 0;
};

export const SoulCommand = { run };
