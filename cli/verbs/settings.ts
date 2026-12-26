import z from "zod";
import { SettingRow } from "../../shared/types/settings.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar settings [<name> [<value>]]
Alone it lists the user's settings with what each takes. With a value it changes one, at once and in the open window. Only Chief of Staff changes them, when the user asks, or the user's own terminal.`;

const Reply = z.object({ rows: z.array(SettingRow) });

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { switches: ["help"] });
  if (values.help) return (console.log(USAGE), 0);
  const [name, ...words] = positionals;
  const body = filled({ name, value: words.join(" ") });
  const { rows } = await ServerCall.ask({ path: "settings", body, reply: Reply });
  for (const { about, name: one, now, takes } of rows)
    console.log(`${one.padEnd(8)} ${now ?? "kept by the window"}  ${takes}  ${about}`);
  return 0;
};

export const SettingsCommand = { run };
