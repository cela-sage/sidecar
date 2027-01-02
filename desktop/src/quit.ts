import { setTimeout as wait } from "node:timers/promises";
import { app, BrowserWindow, dialog } from "electron";
import { failureText } from "../../lib/text.ts";
import { failReason } from "../../shared/api/refusal.ts";
import type { StillNeeded } from "../../shared/types/desktop.ts";
import { type AskedToQuit, Quit, type QuitEvent, type QuitPhase } from "../../shared/utils/quit.ts";
import { api } from "./api.ts";
import { MenuBar } from "./mac/menu-bar.ts";

const COUNT_MS = 4000;
const STOP_ALL_MS = 40_000;
const CLOSE_MS = 15_000;
const LAST_LOOK_MS = 700;

let phase: QuitPhase = "open";
let question: AbortController | undefined;

const step = (event: QuitEvent, leave = (): void => app.quit()): QuitPhase => {
  const was = phase;
  phase = Quit.next(was, event);
  if (phase === "leaving" && was !== "leaving") leave();
  return phase;
};

const unasked = (): void => {
  question?.abort();
  step("unasked");
};

const toReturn = (leave: () => void): void => {
  question?.abort();
  step("unasked", leave);
};

const count = (): Promise<StillNeeded | undefined> =>
  api.desktop.stillNeeded(AbortSignal.timeout(COUNT_MS)).catch(() => undefined);

const reasonOf = (error: unknown): string => failReason(error) ?? failureText(error);

const stopAll = async (awake: string[]): Promise<AskedToQuit> => {
  const failed: AskedToQuit["failed"] = {};
  const { still } = await api.agent.stopAll(AbortSignal.timeout(STOP_ALL_MS)).catch((error: unknown) => {
    failed.reason = reasonOf(error);
    return { still: awake };
  });
  return { needed: { awake: still, commands: 0, resuming: 0, starting: 0, waiting: 0 }, failed };
};

const show = (keys: string[]): void => {
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send("quit:stopping", keys);
};

const put = async (asked: AskedToQuit): Promise<number> => {
  question = new AbortController();
  const options = { ...Quit.question(asked), noLink: true, signal: question.signal, type: "warning" as const };
  const [window] = BrowserWindow.getAllWindows();
  if (!window) app.focus({ steal: true });
  return (await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options))).response;
};

const close = async (event: "stopped" | "unneeded"): Promise<void> => {
  if (step(event) !== "closing") return;
  await api.desktop
    .close(AbortSignal.timeout(CLOSE_MS))
    .catch((error: unknown) => console.error("[quit] Sidecar's server stays up", error));
  step("closed");
};

const settle = async (asked: AskedToQuit): Promise<void> => {
  const { awake } = asked.needed;
  const answer = Quit.answerOf(await put(asked));
  if (answer === "keep" && asked.hasIcon) {
    step("stay");
    return MenuBar.stay();
  }
  const answered = step(answer);
  if (answered === "open") show([]);
  if (answered !== "stopping") return;
  if (awake.length) {
    show(awake);
    const left = await stopAll(awake);
    if (left.needed.awake.length && step("stop-failed") === "asking") return settle(left);
    await wait(LAST_LOOK_MS);
  }
  await close("stopped");
};

const ask = async (): Promise<void> => {
  step("quit");
  const needed = await count();
  if (!needed) return void step("unasked");
  if (!Quit.isNeeded(needed)) return close("unneeded");
  if (step("needed") === "asking") await settle({ hasIcon: MenuBar.isShown(), needed });
};

const guard = (): void => {
  app.on("before-quit", (event) => {
    if (phase === "leaving") return;
    event.preventDefault();
    if (phase === "open") void ask();
  });
};

export const Quitting = { guard, toReturn, unasked };
