import { useDebounceFn, useEventListener } from "@vueuse/core";
import { connect } from "~~/shared/api/request";

const FREEZE_MS = 300;
// The ten calls a stack holds by itself end before the press that led to a refusal.
const CALLS = 30;

const watchFreezes = (): void => {
  new PerformanceObserver((list) => {
    for (const frame of list.getEntries()) {
      const ms = Math.round(frame.duration);
      if (ms >= FREEZE_MS) LogQueue.note({ kind: "slow", what: "window", ms });
    }
  }).observe({ type: "long-animation-frame" });
};

// Vue, the app and its libraries all say what went wrong on the console, so that is the one place that hears them all.
const watchConsole = (): void => {
  const say = console.error;
  console.error = (...args: unknown[]): void => {
    LogQueue.error(args.find((one) => one instanceof Error) ?? new Error());
    say(...args);
  };
};

/** Tells the log on this Mac what goes wrong or slow in the window. */
export default defineNuxtPlugin(() => {
  const { run: tell } = useAction(api.log.tell);
  const events = useEvents();
  let isUp = true;

  const send = async (): Promise<void> => {
    const entries = LogQueue.take();
    if (entries.length) await tell(entries).catch(() => LogQueue.keep(entries));
  };
  const linked = (now: boolean): void => {
    if (now === isUp) return;
    isUp = now;
    LogQueue.note({ kind: "connection", what: "events", did: now ? "up" : "down" });
  };

  LogQueue.onNoted(useDebounceFn(send, 1000, { maxWait: 5000 }));
  events.onLost(() => linked(false));
  events.onReady(() => {
    linked(true);
    void send();
  });

  Error.stackTraceLimit = CALLS;
  connect(LogQueue.hearing);
  watchConsole();
  watchFreezes();
  useEventListener(window, "error", ({ error }: ErrorEvent) => {
    if (error instanceof Error) LogQueue.error(error);
  });
  useEventListener(window, "unhandledrejection", ({ reason }: PromiseRejectionEvent) => {
    if (reason instanceof Error) LogQueue.error(reason);
  });
  useEventListener(window, "pagehide", () => {
    LogQueue.leave();
    void send();
  });
});
