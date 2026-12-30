import z from "zod";
import type { Seat } from "../../types/conversation/status.ts";
import type { Role } from "../../types/workstream/state.ts";
import { QaSeat } from "../qa.ts";
import type { ToolName } from "./name.ts";

export type ToolSeat = Role | "QA";

/** With no `seats` every agent has it, and with none in the list only the user's own terminal does. */
export interface Act {
  words: string;
  seats?: readonly ToolSeat[];
  takes: z.ZodRawShape;
}

export interface Tool {
  name: ToolName;
  title: string;
  words: string;
  hint?: string;
  acts: Record<string, Act>;
}

export interface ToolOffer {
  name: ToolName;
  title: string;
  description: string;
  isDeferred: boolean;
  searchHint?: string;
  inputSchema: Record<string, unknown>;
}

const seatOf = ({ agent, role }: Pick<Seat, "agent" | "role">): ToolSeat => (agent === QaSeat.AGENT ? "QA" : role);

const isOptional = (schema: z.core.$ZodType): boolean => schema instanceof z.ZodOptional;

const fieldsOf = (takes: z.ZodRawShape): string =>
  Object.entries(takes)
    .map(([name, schema]) => (isOptional(schema) ? `${name}?` : name))
    .join(", ");

const lineOf = ([name, { takes, words }]: [string, Act]): string => `- \`${name}\` (${fieldsOf(takes)}): ${words}`;

const inputOf = (acts: [string, Act][], isAlone: boolean): z.ZodObject => {
  if (isAlone) return z.strictObject(Object.assign({}, ...acts.map(([, { takes }]) => takes)));
  const fields = acts.flatMap(([, { takes }]) => Object.entries(takes));
  const isInAll = (name: string): boolean => acts.every(([, { takes }]) => takes[name] && !isOptional(takes[name]));
  return z.strictObject({
    do: z.enum(acts.map(([name]) => name)),
    ...Object.fromEntries(fields.map(([name, schema]) => [name, isInAll(name) ? schema : z.optional(schema)])),
  });
};

/** What a seat is told of a tool, with only the acts that are its own, and nothing where none is. */
const offerOf = ({ acts, hint, name, title, words }: Tool, seat: Pick<Seat, "agent" | "role">): ToolOffer[] => {
  const all = Object.entries(acts);
  const own = all.filter(([, { seats }]) => !seats || seats.includes(seatOf(seat)));
  if (!own.length) return [];
  const isAlone = all.length === 1;
  const { $schema: _dialect, ...inputSchema } = z.toJSONSchema(inputOf(own, isAlone), { io: "input" });
  return [
    {
      name,
      title,
      description: isAlone ? words : [words, own.map(lineOf).join("\n")].join("\n\n"),
      isDeferred: !!hint,
      ...(hint ? { searchHint: hint } : {}),
      inputSchema,
    },
  ];
};

export const Acts = { fieldsOf, offerOf, seatOf };
