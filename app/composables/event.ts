import type { SidecarEvent, Topic } from "~~/shared/types/events";

export interface Events {
  on: <T extends Topic>(topic: T, handler: (event: SidecarEvent<T>) => void) => void;
  /** Runs each time the stream drops, which is the first sign of the server going away. */
  onLost: (handler: () => void) => void;
  onReady: (handler: () => void) => void;
}

type Handler = (event: SidecarEvent) => void;

// One stream for the whole app, open while any handler listens.
const handlers = new Map<Topic, Set<Handler>>();
const lost = new Set<() => void>();
const ready = new Set<() => void>();
let source: EventSource | undefined;
let since: string | undefined;
let close: (() => void) | undefined;

const isTopic = <T extends Topic>(event: SidecarEvent, topic: T): event is SidecarEvent & SidecarEvent<T> =>
  event.topic === topic;

const isEvent = (value: unknown): value is SidecarEvent =>
  !!value &&
  typeof value === "object" &&
  "topic" in value &&
  typeof value.topic === "string" &&
  "at" in value &&
  typeof value.at === "string" &&
  "offset" in value &&
  typeof value.offset === "number";

const deliver = (message: MessageEvent<string>): void => {
  since = message.lastEventId || since;
  const event: unknown = JSON.parse(message.data);
  if (!isEvent(event)) return;
  for (const handler of handlers.get(event.topic) ?? []) handler(event);
};

const listen = (opened: EventSource): void => {
  source = opened;
  opened.addEventListener("ready", (message: MessageEvent<string>) => {
    since = message.lastEventId || since;
    for (const handler of ready) handler();
  });
  for (const topic of handlers.keys()) opened.addEventListener(topic, deliver);
};

const connect = (): void => {
  close = Stream.keep({
    pathOf: () => (since ? `/api/events/stream?since=${since}` : "/api/events/stream"),
    onOpen: listen,
    onLost: () => {
      for (const handler of lost) handler();
    },
  });
};

const off = (topic: Topic, handler: Handler): void => {
  const own = handlers.get(topic);
  own?.delete(handler);
  if (!own?.size) {
    handlers.delete(topic);
    source?.removeEventListener(topic, deliver);
  }
  if (handlers.size) return;
  close?.();
  source = undefined;
};

export const useEvents = (): Events => {
  return {
    on: (topic, handler) => {
      const own: Handler = (event) => {
        if (isTopic(event, topic)) handler(event);
      };
      const isFirst = !handlers.has(topic);
      handlers.set(topic, (handlers.get(topic) ?? new Set()).add(own));
      if (!source) connect();
      else if (isFirst) source.addEventListener(topic, deliver);
      onScopeDispose(() => off(topic, own));
    },
    onLost: (handler) => {
      lost.add(handler);
      onScopeDispose(() => lost.delete(handler));
    },
    onReady: (handler) => {
      ready.add(handler);
      onScopeDispose(() => ready.delete(handler));
    },
  };
};

/** Reads a key's book the first time it is asked for, then again whenever the server says that book changed. */
export const useBookReads = (
  topic: "press.changed" | "reaction.changed",
  read: (key: string) => Promise<void>,
): ((key: string) => void) => {
  const events = useEvents();
  const asked = new Set<string>();
  events.on(topic, ({ data }) => {
    if (asked.has(data.key)) void read(data.key);
  });
  events.onReady(() => {
    for (const key of asked) void read(key);
  });
  return (key) => {
    if (asked.has(key)) return;
    asked.add(key);
    void read(key);
  };
};
