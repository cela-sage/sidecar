import { Env } from "../../../lib/env.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import * as Events from "../../db/events.ts";

export interface EventSweepOptions {
  topics: Topic[];
  run: () => Promise<void>;
  failure: string;
  isReadOnly?: boolean;
}

export interface EventSweeper {
  now: () => Promise<void>;
  soon: () => void;
  start: () => () => void;
}

type Phase = "resting" | "running" | "again";

const isNews = ({ data }: SidecarEvent): boolean => !("doing" in data && data.doing);

const of = ({ failure, isReadOnly = false, run, topics }: EventSweepOptions): EventSweeper => {
  let phase: Phase = "resting";
  let settling: NodeJS.Timeout | undefined;

  const now = async (): Promise<void> => {
    if (phase !== "resting") {
      phase = "again";
      return;
    }
    phase = "running";
    await run().catch((error: unknown) => console.error(failure, error));
    rest();
  };

  const rest = (): void => {
    const isAgain = phase === "again";
    phase = "resting";
    if (isAgain) soon();
  };

  const soon = (): void => {
    settling ??= setTimeout(() => {
      settling = undefined;
      void now();
    }, Env.sweep.settleMs);
  };

  const start = (): (() => void) => {
    if (!isReadOnly && !isLiveRoot()) return () => undefined;
    const unfollow = Events.follow(topics, (landed) => {
      if (landed.some(isNews)) soon();
    });
    const timer = setInterval(soon, Env.sweep.everyMs);
    soon();
    return () => {
      clearTimeout(settling);
      clearInterval(timer);
      unfollow();
    };
  };

  return { now, soon, start };
};

export const EventSweep = { of };
