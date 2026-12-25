import { createEventHook } from "@vueuse/core";
import { parseStack } from "error-stack-parser-es/lite";
import type { FetchContext, FetchHooks } from "ofetch";
import type { LogFrame, WindowEntry, WindowFact } from "~~/shared/types/log";
import { LogRoute } from "~~/shared/utils/log";

const MOST = 50;
const NAME = /^[A-Z]\w{0,60}$/;
const BUILT = /\/_nuxt\/([\w-]+\.js)$/;

const noted = createEventHook<WindowEntry>();
let held: WindowEntry[] = [];

const keep = (entries: WindowEntry[]): void => {
  held = [...entries, ...held].slice(-MOST);
};

const take = (): WindowEntry[] => {
  const entries = held;
  held = [];
  return entries;
};

const note = (fact: WindowFact): void => {
  const entry = { at: new Date().toISOString(), fact };
  held = [...held, entry].slice(-MOST);
  void noted.trigger(entry);
};

// The message stands above the frames and can hold lines that read as frames, so it is cut out first.
const framesOf = ({ message, stack = "" }: Error): LogFrame[] =>
  parseStack(stack.replace(message, "")).flatMap(({ col, file, line }) => {
    const built = BUILT.exec(file ?? "")?.[1];
    return built && line && col ? [{ column: col, file: built, line }] : [];
  });

const error = (failure: Error): void =>
  note({
    kind: "error",
    frames: framesOf(failure),
    ...(NAME.test(failure.name) ? { name: failure.name } : {}),
  });

// Made as the server is asked, since only then does the stack say what was pressed.
const asked = new WeakMap<FetchContext, Error>();

// A read that found nothing or no server is no refusal, since the lost connection has a line of its own, and what the
// log could not tell is told again.
const refused = (context: FetchContext): void => {
  const { options, request, response } = context;
  const method = options.method ?? "GET";
  if (request === LogRoute.PATH || (method === "GET" && (!response || response.status === 404))) return;
  const here = asked.get(context);
  const route = response?.headers.get(LogRoute.HEADER);
  note({
    kind: "refused",
    frames: here ? framesOf(here) : [],
    ...(route ? { ask: `${method} ${route}` } : {}),
    ...(response ? { status: response.status } : {}),
  });
};

/** Hears what the server refuses, on every ask of the window. */
const hearing: FetchHooks = {
  onRequest: (context) => void asked.set(context, new Error()),
  onRequestError: (context) => {
    if (context.error.name !== "AbortError") refused(context);
  },
  onResponseError: refused,
};

const isCut = ({ fact }: WindowEntry): boolean =>
  fact.kind === "connection" || (fact.kind === "refused" && !fact.status);

/** A page that closes or loads again cuts its own requests and streams, which is no fault. */
const leave = (): void => {
  held = held.filter((entry) => !isCut(entry));
};

/** What the window has to tell the log, held until the server has it. */
export const LogQueue = { error, hearing, keep, leave, note, onNoted: noted.on, take };
