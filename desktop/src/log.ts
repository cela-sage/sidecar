import { app, type BrowserWindow, powerMonitor } from "electron";
import manifest from "../../package.json" with { type: "json" };
import { Log, LogFault, LogListen } from "../../lib/log/index.ts";

const ENDED = "clean-exit";

// Said on the console, as Electron does, which is where the log hears it.
const rejected = (reason: unknown): void => console.error(reason);

/** Keeps what only the app sees: its window or a helper process going away, a window that hangs, and the Mac asleep. */
const start = (): void => {
  LogListen.start("app");
  Log.note({
    kind: "setup",
    electron: process.versions.electron,
    macos: process.getSystemVersion(),
    sidecar: manifest.version,
  });
  app.on("render-process-gone", (_event, contents, { exitCode, reason }) => {
    if (reason !== ENDED) Log.note({ kind: "failed", what: contents.getType(), why: reason, exit: exitCode });
  });
  app.on("child-process-gone", (_event, { exitCode, reason, type }) => {
    if (reason !== ENDED) Log.note({ kind: "failed", what: type, why: reason, exit: exitCode });
  });
  app.once("will-quit", () => {
    Log.close();
    Log.note({ kind: "connection", what: "app", did: "down" });
  });
  process.on("uncaughtExceptionMonitor", (error) => Log.note({ kind: "error", ...LogFault.of(error) }));
  process.on("unhandledRejection", rejected);
  powerMonitor.on("suspend", () => Log.note({ kind: "connection", what: "mac", did: "down" }));
  powerMonitor.on("resume", () => Log.note({ kind: "connection", what: "mac", did: "up" }));
};

const watch = (win: BrowserWindow): void => {
  win.on("unresponsive", () => Log.note({ kind: "connection", what: "window", did: "down" }));
  win.on("responsive", () => Log.note({ kind: "connection", what: "window", did: "up" }));
};

export const AppLog = { start, watch };
