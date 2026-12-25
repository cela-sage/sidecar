import { Env } from "~~/lib/env.ts";
import { Log, LogListen } from "~~/lib/log";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { LeftoverLog, NewsLog, PaceLog, RequestLog, SetupLog } from "~~/server/utils/log";

let isOver = false;

// A restart ends the server with a signal and does not wait for its exit, so whichever comes first is the end.
const over = (code: number | string): void => {
  if (isOver) return;
  isOver = true;
  Log.close();
  Log.note({ kind: "connection", what: "server", did: "down", code });
};

export default defineNitroPlugin((nitro) => {
  LogListen.start("server");
  Log.note({ kind: "connection", what: "server", did: "up" });
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => over(signal));
  process.once("exit", over);
  void SetupLog.tell();

  nitro.hooks.hook("request", RequestLog.begin);
  nitro.hooks.hook("error", (error, { event }) => RequestLog.failed(error, event));

  const sweep = (): void => {
    try {
      LeftoverLog.sweep();
    } catch (error) {
      console.error("[log] could not look for leftovers", error);
    }
  };
  const stops = [NewsLog.follow(), PaceLog.watch(), sweepEvery(Env.log.leftoversMs, sweep)];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
