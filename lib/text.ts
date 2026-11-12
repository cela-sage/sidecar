import type z from "zod";

// Python's whitespace, which JS's \s misses at \x1c-\x1f and \x85 and widens with the byte order mark.
const SPACE = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const EDGES = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, "g");
const BREAKS = new RegExp("\\r\\n|[\\n\\r\\v\\f\\x1c-\\x1e\\x85\\u2028\\u2029]");
const NON_ASCII = new RegExp("[\\x80-\\uffff]", "g");

export function strip(text: string): string {
  return text.replace(EDGES, "");
}

// Python's splitlines: every line break it knows, and no empty line after a trailing newline.
export function lines(text: string): string[] {
  const out = text.split(BREAKS);
  if (out.at(-1) === "") out.pop();
  return out;
}

// Only \r\n, \r and \n, unlike lines(): a JSONL record can carry a raw U+2028 inside one of its strings.
export function splitLines(text: string): string[] {
  return text.split(/\r\n|\r|\n/);
}

// Python's json.dumps layout, `", "` and `": "` or indented, so a file python wrote and node rewrites does not churn.
export function pyJson(value: unknown, ascii = true, indent = 0, depth = 0): string {
  const inner = indent ? `\n${" ".repeat(indent * (depth + 1))}` : "";
  const outer = indent ? `\n${" ".repeat(indent * depth)}` : "";
  const sep = indent ? "," : ", ";
  if (Array.isArray(value)) {
    return value.length
      ? `[${inner}${value.map((item) => pyJson(item, ascii, indent, depth + 1)).join(sep + inner)}${outer}]`
      : "[]";
  }
  if (isObject(value)) {
    const entries = Object.entries(value).map(
      ([key, item]) => `${pyJson(key, ascii)}: ${pyJson(item, ascii, indent, depth + 1)}`,
    );
    return entries.length ? `{${inner}${entries.join(sep + inner)}${outer}}` : "{}";
  }
  const text = JSON.stringify(value) ?? "null";
  return ascii ? text.replace(NON_ASCII, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`) : text;
}

// Python's str() of a JSON value, so a missing field still reads `None` in a message the way it always has.
export function pyStr(value: unknown): string {
  if (value === undefined || value === null) return "None"; // external contract: JSON null is Python's None
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value);
}

// Python's ljust, which counts code points where padEnd counts UTF-16 units.
export function pad(text: string, width: number): string {
  return text + " ".repeat(Math.max(0, width - Array.from(text).length));
}

export const errorText = (error: unknown, fallback?: string): string =>
  error instanceof Error ? error.message : (fallback ?? String(error));

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && !!value;

export const isRecord = (value: unknown): value is Record<string, unknown> => isObject(value) && !Array.isArray(value);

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
