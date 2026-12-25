import type { Topic } from "../../../shared/types/events.ts";
import * as Events from "../../db/events.ts";

export interface EventSweepOptions {
  topics: Topic[];
  run: () => Promise<void>;
}

// The first pass always runs, since a change made while Sidecar was closed leaves no event after the log's end.
const of = ({ topics, run }: EventSweepOptions): (() => Promise<void>) => {
  let offset: number | undefined;
  let isRunning = false;
  return async () => {
    if (isRunning) return;
    const isFirst = !offset;
    const slice = Events.read((offset ??= Events.end()), topics);
    offset = slice.offset;
    if (!isFirst && !slice.events.length) return;
    isRunning = true;
    await run().finally(() => (isRunning = false));
  };
};

export const EventSweep = { of };
