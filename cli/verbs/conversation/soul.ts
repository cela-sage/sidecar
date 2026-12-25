import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import z from "zod";
import { ServerCall } from "../../client.ts";
import { filled } from "../../../shared/utils/filled.ts";

const USAGE = `usage: sidecar soul [<key>] --from <file|->
  write this conversation's personality, or the one at <key>, from a file or stdin with -,
  which keeps the old text in the person's history and tells the user both`;

const Written = z.object({ detail: z.object({ name: z.string(), now: z.string() }) });

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({ args, allowPositionals: true, options: { from: { type: "string" } } });
  const [key] = positionals;
  if (!values.from) return (console.log(USAGE), 0);
  const text = readFileSync(values.from === "-" ? 0 : values.from, "utf8").trim();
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
