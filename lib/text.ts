// Only \r\n, \r and \n, since a JSONL record can carry a raw U+2028 inside one of its strings.
export const splitLines = (text: string): string[] => {
  return text.split(/\r\n|\r|\n/);
};

export const errorText = (error: unknown, fallback?: string): string =>
  error instanceof Error ? error.message : (fallback ?? String(error));

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && !!value;

export const failureText = (error: unknown): string => {
  const stderr = isObject(error) && typeof error.stderr === "string" ? error.stderr : "";
  return (stderr || errorText(error)).trim();
};

export const isRecord = (value: unknown): value is Record<string, unknown> => isObject(value) && !Array.isArray(value);
