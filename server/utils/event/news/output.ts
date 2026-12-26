import { Pace } from "../../../../lib/pace.ts";
import * as Events from "../../../db/events.ts";
import { TaskOutputFile } from "../../conversation/process/task-output.ts";
import { Watched } from "../../file/watch.ts";

export interface OutputPlace {
  key: string;
  id: string;
}

interface Waiting extends OutputPlace {
  stop: () => void;
}

const PRINTED = { apartMs: 1000, settleMs: 100 };

const waiting = new Map<string, Waiting>();

const news = Pace.spaced(PRINTED, (path) => {
  const place = waiting.get(path);
  if (!place) return;
  waiting.delete(path);
  Events.publish({ topic: "output.changed", key: place.key, data: { id: place.id, key: place.key } });
});

/** Tells of the next write alone, and reading that asks for one more, so a pane that closed is not told again. */
const next = (place: OutputPlace): void => {
  const path = TaskOutputFile.at(place.key, place.id);
  if (!path || waiting.has(path)) return;
  waiting.set(path, { ...place, stop: Watched.next(path, () => news.soon(path)) });
};

const drop = ({ id, key }: OutputPlace): void => {
  for (const [path, one] of waiting) {
    if (one.id !== id || one.key !== key) continue;
    one.stop();
    waiting.delete(path);
    news.drop(path);
  }
};

export const OutputNews = { drop, next };
