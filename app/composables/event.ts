import { uniq } from "es-toolkit";
import type { KeyedTopic, SidecarEvent, Topic } from "~~/shared/types/events";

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

const keysOf = (data: { key: string } | { keys: string[] }): string[] => ("keys" in data ? data.keys : [data.key]);

/** Reads each key the first time it is asked for, again when an event names it, and all of them once the stream is back. */
export const useKeyReads = (
  topic: KeyedTopic,
  read: (keys: string[]) => Promise<unknown>,
): ((keys: string[]) => void) => {
  const events = useEvents();
  const asked = new Set<string>();
  const readSome = (keys: string[]): void => {
    if (keys.length) void read(keys);
  };
  events.on(topic, ({ data }) => readSome(keysOf(data).filter((key) => asked.has(key))));
  events.onReady(() => readSome([...asked]));
  return (keys) => {
    const fresh = uniq(keys).filter((key) => !asked.has(key));
    for (const key of fresh) asked.add(key);
    readSome(fresh);
  };
};

export interface ShownReads {
  /** The conversation on view. */
  key: () => string | undefined;
  read: (key: string) => Promise<unknown>;
  topics: KeyedTopic[];
}

/** Reads what is on view when it comes into view, when an event names its conversation, and once the stream is back. Out of view it reads nothing. */
export const useShownReads = ({ key, read, topics }: ShownReads): void => {
  const isShown = useFaceShown();
  const events = useEvents();
  const again = (): void => {
    const at = key();
    if (isShown.value && at) void read(at);
  };
  for (const topic of topics)
    events.on(topic, ({ data }) => {
      if (keysOf(data).includes(key() ?? "")) again();
    });
  events.onReady(again);
  watch([isShown, key], again, { immediate: true });
};
