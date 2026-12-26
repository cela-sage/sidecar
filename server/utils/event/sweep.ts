import { Env } from "../../../lib/env.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import * as Events from "../../db/events.ts";

export interface EventSweepOptions {
  topics: Topic[];
  run: () => Promise<void>;
  /** What the log says when a pass fails. */
  failure: string;
  /** It changes nothing on the user's machine, so a server on a copy of the config makes its passes too. */
  isReadOnly?: boolean;
}

export interface EventSweeper {
  /** Makes a pass at once, or one more after the pass that is going. */
  now: () => Promise<void>;
  /** Makes a pass in a moment, for what is told outside the event log. */
  soon: () => void;
  /** Makes one now and after each event, and hands back its stop. */
  start: () => () => void;
}

type Phase = "resting" | "running" | "again";

// Each tool call tells of a turn that goes on, which leaves nothing to do.
const isNews = ({ data }: SidecarEvent): boolean => !("doing" in data && data.doing);

/** Work that an event wakes. One pass a minute looks for what happened while Sidecar was closed or told nobody. */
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

  // A turn's end is told more than once within a moment, so one pass answers them all.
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
