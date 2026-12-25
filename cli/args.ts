import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

export interface Flags<Text extends string, List extends string, Switch extends string> {
  text?: readonly Text[];
  lists?: readonly List[];
  switches?: readonly Switch[];
}

export interface Given<Text extends string, List extends string, Switch extends string> {
  positionals: string[];
  values: { [K in Text]?: string } & { [K in List]?: string[] } & { [K in Switch]?: boolean };
}

/** Refuses a flag it is not told of. A `text` flag takes a value, a `lists` one a value each time, a `switches` one none. */
function read<Text extends string = never, List extends string = never, Switch extends string = never>(
  args: string[],
  flags: Flags<Text, List, Switch>,
): Given<Text, List, Switch>;
function read(args: string[], { text = [], lists = [], switches = [] }: Flags<string, string, string>): object {
  const options = Object.fromEntries([
    ...text.map((name) => [name, { type: "string" }] as const),
    ...lists.map((name) => [name, { type: "string", multiple: true }] as const),
    ...switches.map((name) => [name, { type: "boolean" }] as const),
  ]);
  return parseArgs({ args, options, allowPositionals: true });
}

/** What a flag such as `--from` names: a file, or with `-` what is piped in. */
const textOf = (from: string): string => readFileSync(from === "-" ? 0 : from, "utf8");

export const Args = { read, textOf };
