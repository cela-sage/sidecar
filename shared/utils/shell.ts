export interface ShellSaved {
  path: string;
  size: string;
}

/** Which run of Sidecar's it was, how long it took and when it started. */
export interface ShellRan {
  id: string;
  ms: number;
  startedAt: number;
  /** A message holds its command, whose card shows how it went. */
  isAttached: boolean;
}

export interface ShellOutput {
  stdout: string;
  exit?: number;
}

export type ShellPiece =
  | { kind: "input"; command: string }
  | { kind: "output"; output: ShellOutput }
  | { kind: "run"; command: string; output: ShellOutput; ran: ShellRan };

export interface ShellPrinted {
  command: string;
  exit: number;
  ran: ShellRan;
  /** The file that holds all of an output too long to send. */
  saved?: ShellSaved;
  stdout: string;
}

// What Claude Code's own ! writes, so the model reads a run as it reads a terminal's. Only the output is escaped.
const INPUT = /^<bash-input>([\s\S]*)<\/bash-input>$/;
const BOTH = /^<bash-input>([\s\S]*?)<\/bash-input>\s*(<bash-stdout>[\s\S]*)$/;
const OUTPUT =
  /^<bash-stdout>([\s\S]*?)<\/bash-stdout><bash-stderr>[\s\S]*?<\/bash-stderr>(?:<bash-exit-code>(\d+)<\/bash-exit-code>)?$/;
const RAN = /\n<sidecar-run id="(\w+)" ms="(\d+)" at="(\d+)"( attached)?\/>$/;
const PERSISTED = /^<persisted-output>\n[\s\S]*?\n\nPreview \([^)]+\):\n([\s\S]*)\n<\/persisted-output>\s*$/;
const NO_OUTPUT = "(Bash completed with no output)";
const PREVIEW_CHARS = 2000;
const INTERRUPTED = "[interrupted]";
const STOPPED_EXIT = 130;

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const unescaped = (text: string): string =>
  text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

/** The last whole lines of what a command printed. */
const tail = (text: string, chars: number): string => {
  if (text.length <= chars) return text;
  const end = text.slice(-chars);
  return `...\n${end.slice(end.indexOf("\n") + 1)}`;
};

// A run that failed says why at its end, so the preview is that and not the start Claude Code shows.
const persisted = (stdout: string, { path, size }: ShellSaved): string =>
  `<persisted-output>\nOutput too large (${size}). Full output saved to: ${path}\n\nPreview (last 2KB):\n${escaped(tail(stdout, PREVIEW_CHARS))}\n</persisted-output>`;

/** A command and what it printed, as its agent gets them. */
const format = ({ command, exit, ran: { id, isAttached, ms, startedAt }, saved, stdout }: ShellPrinted): string => {
  const body = saved ? persisted(stdout, saved) : escaped(stdout);
  const stderr = exit === STOPPED_EXIT ? INTERRUPTED : "";
  return [
    `<bash-input>${command}</bash-input>`,
    `<bash-stdout>${body || NO_OUTPUT}</bash-stdout><bash-stderr>${stderr}</bash-stderr><bash-exit-code>${exit}</bash-exit-code>`,
    `<sidecar-run id="${id}" ms="${ms}" at="${startedAt}"${isAttached ? " attached" : ""}/>`,
  ].join("\n");
};

const outputOf = (row: string): ShellOutput | undefined => {
  const [isOutput, stdout = "", exit] = OUTPUT.exec(row) ?? [];
  if (!isOutput) return undefined;
  const shown = PERSISTED.exec(stdout)?.[1] ?? stdout;
  return { stdout: shown === NO_OUTPUT ? "" : unescaped(shown), ...(exit ? { exit: Number(exit) } : {}) };
};

const ranOf = (row: string): ShellRan | undefined => {
  const [, id, ms, at, attached] = RAN.exec(row) ?? [];
  return id ? { id, isAttached: !!attached, ms: Number(ms), startedAt: Number(at) } : undefined;
};

const parse = (row: string): ShellPiece[] => {
  const ran = ranOf(row);
  const [, typed, rest = row] = BOTH.exec(row.replace(RAN, "")) ?? [];
  const output = outputOf(rest);
  if (typed && output && ran) return [{ kind: "run", command: typed, output, ran }];
  const command = output ? typed : INPUT.exec(row)?.[1];
  return [
    ...(command ? [{ kind: "input" as const, command }] : []),
    ...(output ? [{ kind: "output" as const, output }] : []),
  ];
};

export const ShellRow = { STOPPED_EXIT, format, parse, tail };
