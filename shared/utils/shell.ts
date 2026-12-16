export interface ShellSaved {
  path: string;
  size: string;
}

export interface ShellOutput {
  stdout: string;
  stderr: string;
  exit?: number;
  saved?: ShellSaved;
}

export interface ShellRan {
  id: string;
  ms: number;
  isQuiet: boolean;
  startedAt?: number;
}

export type ShellPiece = { kind: "input"; command: string } | ({ kind: "output" } & ShellOutput);

interface Printed {
  stdout: string;
  stderr?: string;
  exit: number;
  saved?: ShellSaved;
}

// What Claude Code's own ! writes, so the model reads a Run as it reads a terminal's. Only the output is escaped.
const INPUT = /^<bash-input>([\s\S]*)<\/bash-input>$/;
const BOTH = /^<bash-input>([\s\S]*?)<\/bash-input>\s*(<bash-stdout>[\s\S]*)$/;
const OUTPUT =
  /^<bash-stdout>([\s\S]*?)<\/bash-stdout><bash-stderr>([\s\S]*?)<\/bash-stderr>(?:<bash-exit-code>(\d+)<\/bash-exit-code>)?$/;
const PERSISTED =
  /^<persisted-output>\nOutput too large \(([^)]+)\)\. Full output saved to: (.+)\n\nPreview \(first [^)]+\):\n([\s\S]*?)\n\.\.\.\n<\/persisted-output>\n?([\s\S]*)$/;
const NO_OUTPUT = "(Bash completed with no output)";
const RAN = /^Ran (\S+) for (\d+) ms(?: from (\d+))?( and started no turn)?$/;
const PREVIEW_CHARS = 2000;

const HELD = "[The user typed into this command, so the rest of its output is held back.]";
const FULL = "[A full-screen program ran here, so it left no text.]";
const INTERRUPTED = "[interrupted]";
const STOPPED_EXIT = 130;

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const unescaped = (text: string): string =>
  text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

const input = (command: string): string => `<bash-input>${command}</bash-input>`;

export interface PersistedOutputOptions {
  stdout: string;
  saved: ShellSaved;
  tail: string;
}

const persisted = ({ stdout, saved: { path, size }, tail }: PersistedOutputOptions): string => {
  const preview = escaped(stdout.slice(0, PREVIEW_CHARS));
  return `<persisted-output>\nOutput too large (${size}). Full output saved to: ${path}\n\nPreview (first 2KB):\n${preview}\n...\n</persisted-output>${tail && `\n${escaped(tail)}`}`;
};

const output = ({ stdout, stderr = "", exit, saved }: Printed): string => {
  const [tail] = [HELD, FULL].filter((line) => stdout.endsWith(line));
  const body = saved ? persisted({ stdout, saved, tail: tail ?? "" }) : escaped(stdout);
  return `<bash-stdout>${body || NO_OUTPUT}</bash-stdout><bash-stderr>${escaped(stderr)}</bash-stderr><bash-exit-code>${exit}</bash-exit-code>`;
};

const outputOf = ([, stdout = "", stderr = "", exit]: RegExpExecArray): ShellPiece => {
  const shared = { kind: "output" as const, stderr: unescaped(stderr), ...(exit ? { exit: Number(exit) } : {}) };
  const [, size, path, preview = "", tail = ""] = PERSISTED.exec(stdout) ?? [];
  if (size && path)
    return { ...shared, stdout: unescaped(tail ? `${preview}\n${tail}` : preview), saved: { path, size } };
  return { ...shared, stdout: stdout === NO_OUTPUT ? "" : unescaped(stdout) };
};

const parse = (row: string): ShellPiece[] => {
  const [, typed, rest = ""] = BOTH.exec(row) ?? [];
  const after = OUTPUT.exec(rest);
  if (typed && after) return [{ kind: "input", command: typed }, outputOf(after)];
  const [, command] = INPUT.exec(row) ?? [];
  if (command) return [{ kind: "input", command }];
  const printed = OUTPUT.exec(row);
  return printed ? [outputOf(printed)] : [];
};

const ranOf = (row: string): ShellRan | undefined => {
  const [, id, ms, startedAt, quiet] = RAN.exec(row.trim()) ?? [];
  if (!id || !ms) return undefined;
  return { id, ms: Number(ms), isQuiet: !!quiet, ...(startedAt ? { startedAt: Number(startedAt) } : {}) };
};

export const ShellRow = { FULL, HELD, INTERRUPTED, STOPPED_EXIT, input, output, parse, ranOf };
