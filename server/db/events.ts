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
  // The conversation the event belongs to, as its 8-hex key; defaults to the Claude Code session running this.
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

// One consumer that throws neither fails the publisher nor keeps the event from the others.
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

/** Hands over what lands from now on, and answers with how to stop. What a consumer throws on comes again, `TRIES` times in all. */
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

// A channel catches up on these when it is next opened, which can be weeks after they landed.
const LASTING: Topic[] = ["relay.sent", "session.spawned"];

/** Deletes what landed longer ago than events are kept. */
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

// An offset past the end is a byte offset from before the log was a table, so its reader is caught up.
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
