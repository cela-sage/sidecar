import { mkdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { createError } from "h3";
import { Pace } from "../../../lib/pace.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import type { ShellRun } from "../../../shared/types/shell.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { ShellRow, type ShellSaved } from "../../../shared/utils/shell.ts";
import { mintId } from "../../../shared/utils/text.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { transcriptOf } from "../conversation/list/transcripts.ts";
import { UserWords } from "../conversation/reach/user.ts";
import { shownFolderOf } from "../file/tree.ts";
import { ShellLedger } from "./ledger.ts";
import { ShellProcess } from "./process.ts";
import { ShellScreen } from "./screen.ts";

export interface ShellPress {
  key: string;
  command: string;
  message?: string;
}

interface Going {
  process: ShellProcess;
  screen: ShellScreen;
  isStopped?: true;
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

const land = async (run: ShellRun, one: Going): Promise<void> => {
  const { id, key, command, message, startedAt } = run;
  const code = await one.process.ended;
  const ms = Date.now() - startedAt;
  const stdout = await one.screen.text();
  going.delete(id);
  printing.drop(id);
  one.screen.close();
  const exit = one.isStopped ? ShellRow.STOPPED_EXIT : code;
  change(id, { state: "landing", exit, ms, printed: shownOf(stdout) });
  const text = ShellRow.format({
    ran: { id, isAttached: !!message, ms, startedAt },
    command,
    exit,
    stdout,
    ...filled({ saved: stdout.length > TOLD_CHARS ? savedOf(run, stdout) : undefined }),
  });
  const { delivered } = await UserWords.printed({ key: Moves.latest(key), text });
  change(id, { state: delivered ? "landed" : "missed" });
};

const isGoing = ({ key, command, message }: ShellPress): boolean =>
  ShellLedger.all().some(
    (run) => run.state === "running" && run.key === key && run.message === message && run.command === command,
  );

const press = (asked: ShellPress): ShellRun => {
  const { key, command, message } = asked;
  if (isGoing(asked)) throw new Refusal("This command is already running");
  const folder = shownFolderOf(key);
  if (!folder) throw createError({ statusCode: 404, statusMessage: "No such conversation" });
  const id = mintId(ID_CHARS);
  const run: ShellRun = { id, key, command, ...filled({ message }), startedAt: Date.now(), state: "running" };
  ShellLedger.add(run);
  const screen = ShellScreen.open();
  const onOutput = (data: string): void => {
    if (!going.has(id)) return;
    screen.feed(data);
    printing.soon(id);
  };
  const one: Going = { process: ShellProcess.start({ command, folder, onOutput }), screen };
  going.set(id, one);
  void land(run, one).catch((error: unknown) => {
    console.error(`[shell] run ${id} did not land`, error);
    change(id, { state: "missed" });
  });
  return run;
};

const of = (key: string): ShellRun[] => {
  const latest = Moves.latest(key);
  return ShellLedger.all().filter((run) => Moves.latest(run.key) === latest);
};

const stop = async (id: string): Promise<void> => {
  const one = going.get(id);
  if (!one) return;
  one.isStopped = true;
  await one.process.stop();
};

/** The server is going, and nothing would hear what they print. */
const end = (): void => {
  for (const { process } of going.values()) void process.stop(true);
};

/** What ran when the server went is over, and nobody heard how it ended. */
const recover = (): void => {
  for (const { id, state } of ShellLedger.all()) {
    if (state === "running" || state === "landing") change(id, { state: "restarted" });
  }
};

/** The commands the user runs from a chat, whose output its agent gets the moment each one ends. */
export const ShellRuns = { end, of, press, recover, stop };
