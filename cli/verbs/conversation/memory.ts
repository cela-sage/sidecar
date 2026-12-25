import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { MemoryKind, type Recalled } from "../../../shared/types/conversation/status.ts";
import { ServerCall } from "../../client.ts";
import { plural } from "../../../shared/utils/text.ts";

const USAGE = `usage: sidecar remember ["<line>" --as fact|lesson|commitment --source "<where>"] | sidecar forget <n> --reason "<why>"
  remember          print your memory, one numbered line each, which loads into every session of yours
  remember "<line>" add a dated, sourced line to it, refused past its cap with the reason and nothing written
  forget <n>        take line n out, and your history keeps the line and the reason`;

const Reply = z.object({ text: z.string(), lines: z.number(), size: z.number(), cap: z.number() });
const As = z.enum(MemoryKind);
const Line = z.coerce.number().int().min(1);

type Change =
  { remember: { text: string; as: MemoryKind; source: string } } | { forget: { n: number; reason: string } };

const recall = (change?: Change): Promise<Recalled> =>
  ServerCall.ask({
    path: "memory",
    body: change,
    reply: Reply,
    isOnce: !!change,
  });

const footOf = ({ lines, size, cap }: Recalled): string => `${plural(lines, "line")}, ${size} of ${cap} characters`;

const remember = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { as: { type: "string" }, source: { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) return (console.log(USAGE), 0);
  const [text] = positionals;
  if (!text) {
    const recalled = await recall();
    console.log(recalled.lines ? `${recalled.text}\n${footOf(recalled)}` : "your memory is empty");
    return 0;
  }
  const as = As.safeParse(values.as);
  if (!as.success || !values.source) throw new Refusal(USAGE, 2);
  const recalled = await recall({ remember: { text, as: as.data, source: values.source } });
  console.log(`remembered as line ${recalled.lines}, ${footOf(recalled)}`);
  return 0;
};

const forget = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { reason: { type: "string" }, help: { type: "boolean" } },
  });
  if (values.help) return (console.log(USAGE), 0);
  const n = Line.safeParse(positionals[0]);
  if (!n.success || !values.reason) throw new Refusal(USAGE, 2);
  const recalled = await recall({ forget: { n: n.data, reason: values.reason } });
  console.log(`forgot line ${n.data}, ${footOf(recalled)}`);
  return 0;
};

export const MemoryCommand = { forget, remember };
