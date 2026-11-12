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

const recordOfLine = (line: string): Record<string, unknown> | undefined => {
  const trimmed = line.trim();
  if (trimmed[0] !== "{") return undefined;
  const value = jsonOf(trimmed);
  return isObject(value) ? value : undefined;
};

const trimmedText = (value: unknown): string | undefined =>
  typeof value === "string" && !!value.trim() ? value.trim() : undefined;

const finiteNumber = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) ? value : undefined;

export const Json = { of: jsonOf, number: finiteNumber, parse: parseJson, recordOf: recordOfLine, text: trimmedText };
