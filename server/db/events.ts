import { EventEmitter } from "node:events";
import { and, desc, gt, inArray, lt, notInArray } from "drizzle-orm";
import type { SidecarEvent, Topic, Topics } from "../../shared/types/events.ts";
import { Host } from "../../lib/claude.ts";
import { Env } from "../../lib/env.ts";
import { db } from "./index.ts";
import { events } from "./schema.ts";
import { isTopic, parse } from "./topics.ts";

export { isTopic };

export interface Publish<T extends Topic> {
  topic: T;
  data: Topics[T];
  key?: string;
}

export interface Slice {
  events: SidecarEvent[];
  offset: number;
}

const published = new EventEmitter<{ published: [] }>().setMaxListeners(0);

export const publish = <T extends Topic>({ topic, data, key = Host.key() || undefined }: Publish<T>): void => {
  const clean = parse(topic, data);
  if (!clean) throw new Error(`not a valid ${topic} event: ${JSON.stringify(data)}`);
  db().insert(events).values({ topic, key, at: new Date().toISOString(), data: clean }).run();
  published.emit("published");
};

export const subscribe = (listener: () => void): (() => void) => {
  const guarded = (): void => {
    try {
      listener();
    } catch (error) {
      console.error("[events] a consumer failed", error);
    }
  };
  published.on("published", guarded);
  return () => published.off("published", guarded);
};

export const end = (): number => {
  const [last] = db().select({ id: events.id }).from(events).orderBy(desc(events.id)).limit(1).all();
  return last?.id ?? 0;
};

const TRIES = 3;

export const follow = (topics: readonly Topic[], heard: (landed: SidecarEvent[]) => void): (() => void) => {
  let offset = end();
  let failures = 0;
  let retry: NodeJS.Timeout | undefined;

  const failed = (from: number, error: unknown): void => {
    failures += 1;
    console.error(`[events] a consumer of ${topics.join(", ")} failed, try ${failures} of ${TRIES}`, error);
    if (failures === TRIES) {
      failures = 0;
      return;
    }
    offset = from;
    clearTimeout(retry);
    retry = setTimeout(catchUp, Env.events.retryMs);
  };

  // The offset moves before the consumer runs, since one that publishes is back here before it returns.
  const catchUp = (): void => {
    const from = offset;
    const slice = read(from, topics);
    offset = slice.offset;
    if (!slice.events.length) return;
    try {
      heard(slice.events);
      failures = 0;
    } catch (error) {
      failed(from, error);
    }
  };

  const stop = subscribe(catchUp);
  return () => {
    clearTimeout(retry);
    stop();
  };
};

const LASTING: Topic[] = ["relay.sent", "session.spawned"];

export const forget = (now = Date.now()): void => {
  const oldest = new Date(now - Env.events.keptMs).toISOString();
  db()
    .delete(events)
    .where(and(lt(events.at, oldest), notInArray(events.topic, LASTING)))
    .run();
};

type Row = typeof events.$inferSelect;

const eventFor = <T extends Topic>(topic: T, row: Row): SidecarEvent<T> | undefined => {
  const data = parse(topic, row.data);
  if (!data) return undefined;
  const event: { topic: T; key?: string; at: string; offset: number; data: Topics[T] } = {
    topic,
    ...(row.key && { key: row.key }),
    at: row.at,
    offset: row.id,
    data,
  };
  return event;
};

const eventOf = (row: Row): SidecarEvent | undefined => (isTopic(row.topic) ? eventFor(row.topic, row) : undefined);

export const read = (since = 0, topics?: readonly Topic[]): Slice => {
  const from = Math.min(since, end());
  const rows = db()
    .select()
    .from(events)
    .where(and(gt(events.id, from), topics ? inArray(events.topic, [...topics]) : undefined))
    .orderBy(events.id)
    .all();
  return { events: rows.flatMap((row) => eventOf(row) ?? []), offset: rows.at(-1)?.id ?? from };
};
