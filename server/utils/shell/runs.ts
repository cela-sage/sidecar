import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { createError } from "h3";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { ShellRun } from "../../../shared/types/shell.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ShellRow, type ShellPrinted, type ShellSaved } from "../../../shared/utils/shell.ts";
import { mintId } from "../../../shared/utils/text.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { UserWords } from "../conversation/reach/user.ts";
import { shownFolderOf } from "../file/tree.ts";
import type { TerminalDesk } from "../terminal/socket.ts";
import { ShellLedger } from "./ledger.ts";
import { ShellProcess, type ShellStarting } from "./process.ts";
import { ShellScreen } from "./screen.ts";
import { ShellTerminal } from "./terminal.ts";
import { ShellValues } from "./values.ts";

export interface ShellPress {
  key: string;
  command: string;
  by?: ShellRun["by"];
  message?: string;
  values?: Record<string, string>;
  heard?: (ended: ShellEnded) => Promise<boolean>;
}

export interface ShellEnded extends Pick<ShellPrinted, "exit" | "saved" | "stdout"> {
  ms: number;
}

/** The process of a command, and the conversation it runs for. */
export interface ShellOwned {
  key: string;
  pid: number;
}

interface Going {
  process: ShellProcess;
  screen: ShellScreen;
  terminal?: ShellTerminal;
  isStopped?: true;
}

interface Landing {
  heard: ShellPress["heard"];
  one: Going;
  run: ShellRun;
}

const ID_CHARS = 8;
const TOLD_CHARS = 30_000;
const SHOWN_CHARS = 8000;
const SHOWN_PACE = { apartMs: 500, settleMs: 100 };

const going = new Map<string, Going>();

const change = (id: string, patch: Partial<ShellRun>): void => {
  const run = ShellLedger.change(id, patch);
  if (!run) return;
  const key = Moves.latest(run.key);
  Events.publish({ topic: "shell.changed", key, data: { key, id } });
};

const savedOf = ({ key, id }: ShellRun, text: string): ShellSaved => {
  const transcript = transcriptOf(Moves.latest(key))?.path;
  const folder = transcript ? join(dirname(transcript), basename(transcript, ".jsonl")) : Sidecar.home();
  const path = join(folder, "tool-results", `shell-${id}.txt`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return { path, size: `${(Buffer.byteLength(text) / 1024).toFixed(1)}KB` };
};

const shownOf = (text: string): string => ShellRow.tail(text, SHOWN_CHARS);

const show = async (id: string): Promise<void> => {
  const text = await going.get(id)?.screen.text();
  if (text && going.has(id)) change(id, { printed: shownOf(text) });
};

const printing = Pace.spaced(SHOWN_PACE, (id) => void show(id));

const print = async (run: ShellRun, { ms, ...ended }: ShellEnded): Promise<boolean> => {
  const { id, key, command, message, startedAt } = run;
  const ran = { command, ran: { id, isAttached: !!message, ms, startedAt }, ...ended };
  const sent = { text: ShellRow.asked(ran), beside: ShellRow.noted(ran) };
  return (await UserWords.ran({ key: Moves.latest(key), ...sent })).delivered;
};

const land = async ({ heard, one, run }: Landing): Promise<void> => {
  const { id, startedAt } = run;
  const code = await one.process.ended;
  const ms = Date.now() - startedAt;
  const stdout = await one.screen.text();
  going.delete(id);
  printing.drop(id);
  one.terminal?.close();
  one.screen.close();
  const exit = one.isStopped ? ShellRow.STOPPED_EXIT : code;
  change(id, { state: "landing", exit, ms, printed: shownOf(stdout) });
  const saved = stdout.length > TOLD_CHARS ? savedOf(run, stdout) : undefined;
  const ended = { exit, ms, stdout, ...filled({ saved }) };
  const isHeard = await (heard ? heard(ended) : print(run, ended));
  change(id, { state: isHeard ? "landed" : "missed" });
};

const piped = (id: string, starting: Omit<ShellStarting, "onOutput">): Going => {
  const screen = ShellScreen.open();
  const onOutput = (data: string): void => {
    if (!going.has(id)) return;
    screen.feed(data);
    printing.soon(id);
  };
  return { process: ShellProcess.start({ ...starting, onOutput }), screen };
};

const inTerminal = (id: string, starting: Omit<ShellStarting, "onOutput">): Going => {
  const terminal = ShellTerminal.open({
    ...starting,
    id,
    onAsking: (isAsking) => change(id, { isAsking }),
    onOutput: () => printing.soon(id),
  });
  return { process: terminal.process, screen: terminal.screen, terminal };
};

const isGoing = ({ key, command, message }: ShellPress): boolean =>
  ShellLedger.all().some(
    (run) => run.state === "running" && run.key === key && run.message === message && run.command === command,
  );

const press = (asked: ShellPress): ShellRun => {
  const { by, key, command, message, values, heard } = asked;
  if (isGoing(asked)) throw new Refusal("This command is already running");
  const folder = shownFolderOf(key);
  if (!folder) throw createError({ statusCode: 404, statusMessage: "No such conversation" });
  const id = mintId(ID_CHARS);
  const run: ShellRun = { id, key, command, ...filled({ by, message }), startedAt: Date.now(), state: "running" };
  const starting = { ...ShellValues.of(command, values), folder };
  const one = by ? piped(id, starting) : inTerminal(id, starting);
  ShellLedger.add(run);
  going.set(id, one);
  void land({ heard, one, run }).catch((error: unknown) => {
    console.error(`[shell] run ${id} did not land`, error);
    change(id, { state: "missed" });
  });
  return run;
};

const of = (key: string): ShellRun[] => {
  const latest = Moves.latest(key);
  return ShellLedger.all().filter((run) => Moves.latest(run.key) === latest);
};

/** Forgets what ended after a time and stands in the chat by itself, because a rewind took the row that told of it. */
const rewound = (key: string, since: number): void => {
  for (const { by, id, message, ms = 0, startedAt } of of(key))
    if (!by && !message && !going.has(id) && startedAt + ms >= since) ShellLedger.drop(id);
};

const stop = async (id: string): Promise<void> => {
  const one = going.get(id);
  if (!one) return;
  one.isStopped = true;
  await one.process.stop();
};

const terminalOf = (id: string): ShellTerminal | undefined => going.get(id)?.terminal;

/** The commands a page can follow and type in, while they run. */
const desk: TerminalDesk = {
  join: (id, viewer) => {
    const terminal = terminalOf(id);
    terminal?.join(viewer);
    return !!terminal;
  },
  leave: (id, viewer) => terminalOf(id)?.leave(viewer),
  resize: (id, size) => terminalOf(id)?.resize(size),
  write: (id, data) => terminalOf(id)?.write(data),
};

const running = (): number => going.size;

const processes = (): ShellOwned[] =>
  ShellLedger.all().flatMap(({ id, key }) => {
    const pid = going.get(id)?.process.pid;
    return pid ? [{ key: Moves.latest(key), pid }] : [];
  });

/** The server is going, and nothing would hear what they print. */
const end = (): void => {
  for (const { process } of going.values()) void process.stop(true);
};

/** What ran when the server went is over, and nobody heard how it ended. */
const recover = (): ShellRun[] => {
  const lost = ShellLedger.all().filter(({ state }) => state === "running" || state === "landing");
  for (const { id } of lost) change(id, { state: "restarted" });
  return lost;
};

export const ShellRuns = { desk, end, of, press, processes, recover, rewound, running, stop };
