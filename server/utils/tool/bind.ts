import z from "zod";
import { Refusal } from "../../../lib/refusal.ts";
import { type Act, Acts } from "../../../shared/utils/tool/index.ts";
import type { ToolName } from "../../../shared/utils/tool/name.ts";

type Known = Record<string, Act>;

type Given<A extends Act> = z.output<z.ZodObject<A["takes"], z.core.$strict>>;

/** What each act of a tool does with what it was given, and the words its caller reads. */
export type Runs<A extends Known> = {
  [Name in keyof A]: (given: Given<A[Name]>, session: string) => string | Promise<string>;
};

export interface ToolCall {
  session: string;
  input: Record<string, unknown>;
}

export type ToolRun = (call: ToolCall) => Promise<string>;

interface Reading<A extends Act> {
  what: string;
  act: A;
  input: Record<string, unknown>;
}

interface Bound<A extends Known> {
  name: ToolName;
  acts: A;
}

const wrongOf = ({ issues }: z.ZodError): string =>
  issues.map(({ message, path }) => [path.join("."), message].filter(Boolean).join(": ")).join("; ");

const read = <A extends Act>({ what, act, input }: Reading<A>): Given<A> => {
  const takes: A["takes"] = act.takes;
  const given = z.strictObject(takes).safeParse(input);
  if (given.success) return given.data;
  throw new Refusal(`${what} takes ${Acts.fieldsOf(takes) || "nothing else"}. ${wrongOf(given.error)}`, 2);
};

const isActOf = <A extends Known>(acts: A, name: unknown): name is keyof A & string =>
  typeof name === "string" && Object.hasOwn(acts, name);

const bind = <A extends Known>({ name, acts }: Bound<A>, runs: Runs<A>): ToolRun => {
  const names = Object.keys(acts);
  const alone = names.length === 1 ? names[0] : undefined;
  const run = async <N extends keyof A & string>(asked: N, { input, session }: ToolCall): Promise<string> => {
    const what = alone ? `\`${name}\`` : `\`${name}\` with \`do\` ${asked}`;
    return runs[asked](read<A[N]>({ what, act: acts[asked], input }), session);
  };
  return async ({ session, input: { do: asked = alone, ...input } }) => {
    if (isActOf(acts, asked)) return run(asked, { input, session });
    throw new Refusal(`\`${name}\` needs \`do\`, which is one of: ${names.join(", ")}`, 2);
  };
};

export const ToolRuns = { bind, wrongOf };
