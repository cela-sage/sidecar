// Python's whitespace, which JS's \s misses at \x1c-\x1f and \x85 and widens with the byte order mark.
const SPACE = "\\t\\n\\v\\f\\r\\x1c-\\x1f \\x85\\xa0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000";
const EDGES = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, "g");
const BREAKS = new RegExp("\\r\\n|[\\n\\r\\v\\f\\x1c-\\x1e\\x85\\u2028\\u2029]");
const NON_ASCII = new RegExp("[\\x80-\\uffff]", "g");

export const strip = (text: string): string => {
  return text.replace(EDGES, "");
};

// Python's splitlines: every line break it knows, and no empty line after a trailing newline.
export const lines = (text: string): string[] => {
  const out = text.split(BREAKS);
  if (out.at(-1) === "") out.pop();
  return out;
};

// Only \r\n, \r and \n, unlike lines(): a JSONL record can carry a raw U+2028 inside one of its strings.
export const splitLines = (text: string): string[] => {
  return text.split(/\r\n|\r|\n/);
};

export interface PyJsonOptions {
  value: unknown;
  ascii?: boolean;
  indent?: number;
  depth?: number;
}

// Python's json.dumps layout, `", "` and `": "` or indented, so a file python wrote and node rewrites does not churn.
export const pyJson = ({ value, ascii = true, indent = 0, depth = 0 }: PyJsonOptions): string => {
  const inner = indent ? `\n${" ".repeat(indent * (depth + 1))}` : "";
  const outer = indent ? `\n${" ".repeat(indent * depth)}` : "";
  const sep = indent ? "," : ", ";
  if (Array.isArray(value)) {
    return value.length
      ? `[${inner}${value.map((item) => pyJson({ value: item, ascii, indent, depth: depth + 1 })).join(sep + inner)}${outer}]`
      : "[]";
  }
  if (isObject(value)) {
    const entries = Object.entries(value).map(
      ([key, item]) => `${pyJson({ value: key, ascii })}: ${pyJson({ value: item, ascii, indent, depth: depth + 1 })}`,
    );
    return entries.length ? `{${inner}${entries.join(sep + inner)}${outer}}` : "{}";
  }
  const text = JSON.stringify(value) ?? "null";
  return ascii ? text.replace(NON_ASCII, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`) : text;
};

// Python's str() of a JSON value, so a missing field still reads `None` in a message the way it always has.
export const pyStr = (value: unknown): string => {
  if (value === undefined || value === null) return "None"; // external contract: JSON null is Python's None
  if (typeof value === "boolean") return value ? "True" : "False";
  return String(value);
};

// Python's ljust, which counts code points where padEnd counts UTF-16 units.
export const pad = (text: string, width: number): string => {
  return text + " ".repeat(Math.max(0, width - Array.from(text).length));
};

export const errorText = (error: unknown, fallback?: string): string =>
  error instanceof Error ? error.message : (fallback ?? String(error));

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && !!value;

export const failureText = (error: unknown): string => {
  const stderr = isObject(error) && typeof error.stderr === "string" ? error.stderr : "";
  return (stderr || errorText(error)).trim();
};

export const isRecord = (value: unknown): value is Record<string, unknown> => isObject(value) && !Array.isArray(value);
