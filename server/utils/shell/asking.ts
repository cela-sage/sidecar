import { Pace } from "../../../lib/pace.ts";
import { Processes } from "../../../lib/processes.ts";
import type { ShellScreen } from "./screen.ts";

export interface ShellAsking {
  close: () => void;
  heard: () => void;
  typed: (data: string) => void;
}

export interface ShellAskingOptions {
  id: string;
  onChange: (isAsking: boolean) => void;
  pid: number;
  screen: ShellScreen;
}

const QUIET_MS = 300;
const ECHO_MS = 200;
const QUESTION = /[:?>❯›»]$|[[(][^\])]*\by(es)?\b[^\])]*[\])]$|\bpress\b/i;

const takesKeys = async (pid: number): Promise<boolean> => {
  const front = await Processes.frontOf(pid);
  return !!front && Processes.takesKeys(front.tty);
};

// Nothing tells a program that waits from one that works, so it asks when it went quiet on a question or takes each key itself.
const open = ({ id, onChange, pid, screen }: ShellAskingOptions): ShellAsking => {
  let isAsking = false;
  let isBusy = false;
  let isOver = false;
  let spokeAt = 0;
  let typedAt = 0;

  const say = (next: boolean): void => {
    if (isOver || next === isAsking) return;
    isAsking = next;
    onChange(next);
  };

  const look = async (): Promise<void> => {
    if (screen.isFull()) return say(true);
    const wasBusy = isBusy;
    isBusy = Date.now() - spokeAt < QUIET_MS;
    if (!isBusy) return say(QUESTION.test(screen.cursorLine().trim()) || (await takesKeys(pid)));
    if (wasBusy) say(false);
    looks.soon(id);
  };

  const looks = Pace.spaced({ apartMs: QUIET_MS, settleMs: QUIET_MS }, () => void look());

  return {
    close: () => {
      isOver = true;
      looks.drop(id);
    },
    heard: () => {
      if (Date.now() - typedAt < ECHO_MS) return;
      spokeAt = Date.now();
      looks.soon(id);
    },
    typed: (data) => {
      typedAt = data.includes("\r") ? 0 : Date.now();
      if (!typedAt) looks.soon(id);
    },
  };
};

export const ShellAsking = { open };
