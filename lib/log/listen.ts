import type { ChildProcess } from "node:child_process";
import { subscribe } from "node:diagnostics_channel";
import { basename } from "node:path";
import type { ErrorFact, LogSource } from "../../shared/types/log.ts";
import { Host } from "../claude.ts";
import { isObject } from "../text.ts";
import { Log } from "./book.ts";
import { LogFault } from "./fault.ts";

const SLOW_MS = 5000;
const PROGRAMS = new Set(["claude", "git", "pnpm"]);
const VERB = /^-{0,2}[a-z][a-z-]{0,30}$/;
// git takes these before its verb, each with a value of its own.
const VALUED = new Set(["-C", "-c"]);
// A sign-in waits on the user, and one that is missing answers with an exit code.
const QUIET = new Set(["claude auth"]);
const LINES: Record<string, ErrorFact["kind"]> = { error: "error", info: "note", warn: "error" };

let isHearing = false;

// A line written while one is being read is the log's own trouble, and hearing it again would never end.
const hear = (kind: ErrorFact["kind"], args: unknown): void => {
  if (isHearing || !Array.isArray(args)) return;
  isHearing = true;
  try {
    const said = LogFault.ofLine({ args, here: new Error() });
    if (Object.keys(said).length) Log.note({ kind, ...said });
  } catch {
    return;
  } finally {
    isHearing = false;
  }
};

const verbOf = (args: string[]): string | undefined => {
  const [first = "", , ...rest] = args;
  return VALUED.has(first) ? verbOf(rest) : first;
};

/** A program and its verb, such as `git status`, and never what it was told. */
const nameOf = ({ spawnargs, spawnfile }: ChildProcess): string | undefined => {
  const program = spawnfile === Host.binary() ? "claude" : basename(spawnfile);
  if (!PROGRAMS.has(program)) return undefined;
  const verb = verbOf(spawnargs.slice(1));
  return verb && VERB.test(verb) ? `${program} ${verb}` : program;
};

// Claude Code exits with a code of its own when Sidecar ends it, which is no failure.
const over = (child: ChildProcess, ms: number): void => {
  const name = nameOf(child);
  if (!name || QUIET.has(name)) return;
  const { exitCode, killed: isEndedHere, signalCode } = child;
  const isFailed = name.startsWith("claude") && !isEndedHere && (!!exitCode || !!signalCode);
  if (isFailed)
    Log.note({
      kind: "failed",
      what: name,
      ms,
      ...(exitCode ? { exit: exitCode } : {}),
      ...(signalCode ? { signal: signalCode } : {}),
    });
  else if (ms >= SLOW_MS) Log.note({ kind: "slow", what: "command", name, ms });
};

const isChild = (value: unknown): value is ChildProcess => isObject(value) && typeof value.once === "function";

const watch = (message: unknown): void => {
  const child = isObject(message) ? message.process : undefined;
  if (!isChild(child)) return;
  const from = performance.now();
  child.once("exit", () => over(child, Math.round(performance.now() - from)));
};

/** Hears what this process writes to its console and how long the commands it runs take, through Node's own channels. */
const start = (from: LogSource): void => {
  Log.open(from);
  for (const [method, kind] of Object.entries(LINES)) subscribe(`console.${method}`, (args) => hear(kind, args));
  subscribe("child_process", watch);
};

export const LogListen = { start };
