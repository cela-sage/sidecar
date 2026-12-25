import { app, BrowserWindow, dialog } from "electron";
import { failureText } from "../../lib/text.ts";
import { failReason } from "../../shared/api/refusal.ts";
import { Quit, type QuitEvent, type QuitPhase } from "../../shared/utils/quit.ts";
import { api } from "./api.ts";

const COUNT_MS = 2000;
const STOP_ALL_MS = 40_000;

let phase: QuitPhase = "open";
let question: AbortController | undefined;

const step = (event: QuitEvent): QuitPhase => {
  const was = phase;
  phase = Quit.next(was, event);
  if (phase === "leaving" && was !== "leaving") app.quit();
  return phase;
};

// A shutdown or a script has no one to answer, so it closes any question that is up and leaves.
const unasked = (): void => {
  question?.abort();
  step("unasked");
};

const agentsOnline = async (): Promise<number> => (await api.agent.online(AbortSignal.timeout(COUNT_MS))).keys.length;

const stopAgents = async (): Promise<void> => {
  await api.agent.stopAll(AbortSignal.timeout(STOP_ALL_MS));
};

const refusalOf = (error: unknown): string => failReason(error) ?? failureText(error);

const ask = async (): Promise<void> => {
  step("quit");
  const online = await agentsOnline().catch(() => 0);
  if (step(online ? "some-online" : "none-online") !== "asking") return;
  question = new AbortController();
  const options = { ...Quit.question(online), noLink: true, signal: question.signal, type: "warning" as const };
  const [window] = BrowserWindow.getAllWindows();
  const { response } = await (window ? dialog.showMessageBox(window, options) : dialog.showMessageBox(options));
  if (step(Quit.answerOf(response)) !== "stopping") return;
  const failure = await stopAgents().catch(refusalOf);
  step(failure ? "stop-failed" : "stopped");
  if (failure)
    dialog.showErrorBox(
      "Could not stop the agents",
      `${failure}\n\nSidecar stays open. Put everyone to sleep, in Settings, tries again.`,
    );
};

const guard = (): void => {
  app.on("before-quit", (event) => {
    if (phase === "leaving") return;
    event.preventDefault();
    if (phase === "open") void ask();
  });
};

/** Quitting asks first when agents are online, unless a script or a shutdown is what quits. */
export const Quitting = { guard, unasked };
