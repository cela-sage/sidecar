import type z from "zod";
import { ASKS } from "./asks.ts";
import { CARDS } from "./cards.ts";
import { DRAWINGS } from "./drawings.ts";
import type { InkShape, InkSlash, InkSurface } from "./entry.ts";
import { INLINE } from "./inline.ts";
import { TEXT } from "./text.ts";

const entries = { ...TEXT, ...INLINE, ...CARDS, ...DRAWINGS, ...ASKS } satisfies Record<string, InkShape>;

export type InkName = keyof typeof entries;
export type InkEntry<Name extends InkName = InkName> = (typeof entries)[Name];
export type InkProps<Name extends InkName> = z.output<InkEntry<Name>["props"]>;
export type InkWritten = {
  [Name in InkName]: InkEntry<Name>["form"] extends "block" | "inline" ? Name : never;
}[InkName];

const isName = (name: string): name is InkName => Object.hasOwn(entries, name);

const names = Object.keys(entries).filter(isName);

const of = (name: string): InkShape | undefined => (isName(name) ? entries[name] : undefined);

const isWritten = (entry: InkShape): boolean => entry.form === "block" || entry.form === "inline";

const slashOf = (surface: InkSurface): { name: InkName; slash: InkSlash }[] =>
  names.flatMap((name) => {
    const entry: InkShape = entries[name];
    return entry.slash && entry.where.includes(surface) ? [{ name, slash: entry.slash }] : [];
  });

export const InkRegistry = { entries, isName, isWritten, names, of, slashOf };
