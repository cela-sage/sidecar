import { setTimeout as wait } from "node:timers/promises";
import { app, BrowserWindow, dialog } from "electron";
import { failureText } from "../../lib/text.ts";
import { failReason } from "../../shared/api/refusal.ts";
import { type AskedToQuit, Quit, type QuitEvent, type QuitPhase } from "../../shared/utils/quit.ts";
import { api } from "./api.ts";

const COUNT_MS = 2000;
const STOP_ALL_MS = 40_000;
const LAST_LOOK_MS = 700;

let phase: QuitPhase = "open";
let question: AbortController | undefined;

const step = (event: QuitEvent, leave = (): void => app.quit()): QuitPhase => {
  const was = phase;
  phase = Quit.next(was, event);
  if (phase === "leaving" && was !== "leaving") leave();
  return phase;
};

// A shutdown or a script has no one to answer, so it closes any question that is up and leaves.
const unasked = (): void => {
  question?.abort();
  step("unasked");
};

/** Leaves by `leave`, for an update that opens Sidecar again by itself, so the agents are no question. */
const toReturn = (leave: () => void): void => {
  question?.abort();
  step("unasked", leave);
};

const online = async (): Promise<string[]> => (await api.agent.online(AbortSignal.timeout(COUNT_MS))).keys;

/** Stops them all, and says who is left. */
const stopAll = async (): Promise<AskedToQuit> => {
  const { still } = await api.agent.stopAll(AbortSignal.timeout(STOP_ALL_MS));
  return { keys: still, failed: {} };
};

const reasonOf = (error: unknown): string => failReason(error) ?? failureText(error);

/** Has the window show these agents stopping, and with none show itself again. */
const show = (keys: string[]): void => {
  for (const window of BrowserWindow.getAllWindows()) window.webContents.send("quit:stopping", keys);
};

const put = async (asked: AskedToQuit): Promise<number> => {
  question = new AbortController();
  const options = { ...Quit.question(asked), noLink: true, signal: question.signal, type: "warning" as const };
  const [window] = BrowserWindow.getAllWindows();
  return (await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options))).response;
};

// The window closes with the app, so it waits a moment for the last agent to be seen stopping.
const settle = async (asked: AskedToQuit): Promise<void> => {
  const { keys } = asked;
  const answered = step(Quit.answerOf(await put(asked)));
  if (answered === "open") show([]);
  if (answered !== "stopping") return;
  show(keys);
  const left = await stopAll().catch((error: unknown) => ({ keys, failed: { reason: reasonOf(error) } }));
  if (left.keys.length && step("stop-failed") === "asking") return settle(left);
  await wait(LAST_LOOK_MS);
  step("stopped");
};

const ask = async (): Promise<void> => {
  step("quit");
  const keys = await online().catch(() => []);
  if (step(keys.length ? "some-online" : "none-online") === "asking") await settle({ keys });
};

const guard = (): void => {
  app.on("before-quit", (event) => {
    if (phase === "leaving") return;
    event.preventDefault();
    if (phase === "open") void ask();
  });
};

/** Quitting asks first when agents are online, unless a script or a shutdown is what quits. */
export const Quitting = { guard, toReturn, unasked };
