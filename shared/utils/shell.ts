import { BesideNote } from "./conversation/beside.ts";
import { filled } from "./filled.ts";

export interface ShellSaved {
  path: string;
  size: string;
}

export interface ShellRan {
  id: string;
  ms: number;
  startedAt: number;
  isAttached: boolean;
}

export interface ShellOutput {
  stdout: string;
  exit?: number;
}

export type ShellPiece =
  | { kind: "asked" }
  | { kind: "input"; command: string }
  | { kind: "output"; output: ShellOutput }
  | { kind: "run"; command: string; output: ShellOutput; ran: ShellRan };

export interface ShellPrinted {
  command: string;
  exit: number;
  ran: ShellRan;
  saved?: ShellSaved;
  stdout: string;
}

// What Claude Code's own ! writes, so the model reads a run as it reads a terminal's. Only the output is escaped.
const INPUT = /^<bash-input>([\s\S]*)<\/bash-input>$/;
const BOTH = /^<bash-input>([\s\S]*?)<\/bash-input>\s*(<bash-stdout>[\s\S]*)$/;
const OUTPUT =
  /^<bash-stdout>([\s\S]*?)<\/bash-stdout><bash-stderr>[\s\S]*?<\/bash-stderr>(?:<bash-exit-code>(\d+)<\/bash-exit-code>)?$/;
const RAN = /\n<sidecar-run id="(\w+)" ms="(\d+)" at="(\d+)"( attached)?\/>$/;
const ASKED = /^<bash-input>[\s\S]*<\/bash-input>\n<sidecar-run id="\w+">[^<]*<\/sidecar-run>$/;
const PERSISTED = /^<persisted-output>\n[\s\S]*?\n\nPreview \([^)]+\):\n([\s\S]*)\n<\/persisted-output>\s*$/;
const NO_OUTPUT = "(Bash completed with no output)";
const PREVIEW_CHARS = 2000;
const NOTED = "the command the user ran in this chat";
const INTERRUPTED = "[interrupted]";
const STOPPED_EXIT = 130;

const escaped = (text: string): string => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const unescaped = (text: string): string =>
  text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");

const tail = (text: string, chars: number): string => {
  if (text.length <= chars) return text;
  const end = text.slice(-chars);
  return `...\n${end.slice(end.indexOf("\n") + 1)}`;
};

const persisted = (stdout: string, { path, size }: ShellSaved): string =>
  `<persisted-output>\nOutput too large (${size}). Full output saved to: ${path}\n\nPreview (last 2KB):\n${escaped(tail(stdout, PREVIEW_CHARS))}\n</persisted-output>`;

const printedOf = ({ saved, stdout }: Pick<ShellPrinted, "saved" | "stdout">): string =>
  `<bash-stdout>${(saved ? persisted(stdout, saved) : escaped(stdout)) || NO_OUTPUT}</bash-stdout>`;

const printed = ({ command, exit, ran: { id, isAttached, ms, startedAt }, saved, stdout }: ShellPrinted): string => {
  const stderr = exit === STOPPED_EXIT ? INTERRUPTED : "";
  return [
    `<bash-input>${command}</bash-input>`,
    `${printedOf({ stdout, ...filled({ saved }) })}<bash-stderr>${stderr}</bash-stderr><bash-exit-code>${exit}</bash-exit-code>`,
    `<sidecar-run id="${id}" ms="${ms}" at="${startedAt}"${isAttached ? " attached" : ""}/>`,
  ].join("\n");
};

// The id keeps two runs of one command apart, where Claude Code drops a message it was just sent.
const asked = ({ command, ran }: Pick<ShellPrinted, "command" | "ran">): string =>
  `<bash-input>${command}</bash-input>\n<sidecar-run id="${ran.id}">What it printed is in Sidecar's note beside this message.</sidecar-run>`;

const noted = (run: ShellPrinted): string => BesideNote.textOf({ of: NOTED, came: printed(run) });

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
  if (ASKED.test(row)) return [{ kind: "asked" }];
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

const parseNoted = (note: string): ShellPiece[] => parse(BesideNote.cameOf({ of: NOTED, text: note }) ?? "");

export const ShellRow = { STOPPED_EXIT, asked, noted, parse, parseNoted, printedOf, tail };
