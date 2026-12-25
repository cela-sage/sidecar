import type z from "zod";
import { isObject } from "./text.ts";

const jsonOf = (text = ""): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

const parseJson = <S extends z.ZodType>(schema: S, text?: string): z.output<S> | undefined =>
  schema.safeParse(jsonOf(text)).data;

const record = (value: unknown): Record<string, unknown> | undefined => (isObject(value) ? value : undefined);

const recordOfLine = (line: string): Record<string, unknown> | undefined => {
  const trimmed = line.trim();
  return trimmed[0] === "{" ? record(jsonOf(trimmed)) : undefined;
};

const trimmedText = (value: unknown): string | undefined =>
  typeof value === "string" && !!value.trim() ? value.trim() : undefined;

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

const millisOf = (value: unknown): number | undefined =>
  finiteNumber(value) ?? finiteNumber(Date.parse(trimmedText(value) ?? ""));

export const Json = {
  at: millisOf,
  of: jsonOf,
  number: finiteNumber,
  parse: parseJson,
  record,
  recordOf: recordOfLine,
  text: trimmedText,
};
