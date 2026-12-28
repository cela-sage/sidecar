import type { Topic } from "../../../shared/types/events.ts";
import * as Events from "../../db/events.ts";

export interface AlarmOf {
  topic: Topic;
  key: string;
}

export interface Alarm<T extends Topic> extends Events.Publish<T> {
  key: string;
  at: number;
}

const waiting = new Map<string, NodeJS.Timeout>();

const idOf = ({ topic, key }: AlarmOf): string => `${topic} ${key}`;

const clear = (of: AlarmOf): void => {
  clearTimeout(waiting.get(idOf(of)));
  waiting.delete(idOf(of));
};

const set = <T extends Topic>({ at, ...event }: Alarm<T>): void => {
  clear(event);
  const ring = (): void => {
    waiting.delete(idOf(event));
    Events.publish(event);
  };
  waiting.set(idOf(event), setTimeout(ring, Math.max(0, at - Date.now())).unref());
};

export const Alarms = { clear, set };
