import { FileKind } from "./file-kind.ts";

const LINE = /^Attached: (\/.+)$/;

const line = (path: string): string => `Attached: ${path}`;

const append = (text: string, paths: string[]): string =>
  [text.trim(), ...(paths.length ? [paths.map(line).join("\n")] : [])].filter(Boolean).join("\n\n");

// The sidecar appends its files as the last lines of a message, so only that trailing run is read back, never a quote.
const mediaOf = (
  text: string,
  isShown: (path: string) => boolean = () => true,
): { text: string; paths: string[]; pages: string[] } => {
  const lines = text.trimEnd().split("\n");
  let start = lines.length;
  while (start > 0 && LINE.test(lines[start - 1] ?? "")) start--;
  const kept = lines.slice(0, start);
  const [paths, pages]: [string[], string[]] = [[], []];
  for (const one of lines.slice(start)) {
    const path = LINE.exec(one)?.[1] ?? "";
    const kind = FileKind.of(path);
    if (kind === "image" && isShown(path)) paths.push(path);
    else if (kind === "page" && isShown(path)) pages.push(path);
    else kept.push(one);
  }
  return { text: kept.join("\n").trimEnd(), paths, pages };
};

const without = (text: string, paths: string[]): string => {
  if (!paths.length) return text;
  const gone = new Set(paths.map(line));
  return text
    .split("\n")
    .filter((one) => !gone.has(one))
    .join("\n");
};

export const AttachedFiles = { append, line, mediaOf, without };
