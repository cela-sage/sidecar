import { Env } from "../../../lib/env.ts";
import { isLiveRoot } from "../../../lib/sidecar/paths.ts";
import type { SidecarEvent, Topic } from "../../../shared/types/events.ts";
import * as Events from "../../db/events.ts";

export interface EventSweepOptions {
  topics: Topic[];
  run: () => Promise<void>;
  failure: string;
  apartMs?: number;
  isAnyRoot?: boolean;
  isNews?: (event: SidecarEvent) => boolean;
  settleMs?: number;
}

export interface EventSweeper {
  now: () => Promise<void>;
  soon: () => void;
  start: () => () => void;
}

type Phase = "resting" | "running" | "again";

const isRest = ({ data }: SidecarEvent): boolean => !("doing" in data && data.doing);

const of = ({
  apartMs = 0,
  failure,
  isAnyRoot = false,
  isNews = isRest,
  run,
  settleMs = Env.sweep.settleMs,
  topics,
}: EventSweepOptions): EventSweeper => {
  let phase: Phase = "resting";
  let ranAt = 0;
  let settling: NodeJS.Timeout | undefined;

  const now = async (): Promise<void> => {
    if (phase !== "resting") {
      phase = "again";
      return;
    }
    phase = "running";
    ranAt = Date.now();
    await run().catch((error: unknown) => console.error(failure, error));
    rest();
  };

  const rest = (): void => {
    const isAgain = phase === "again";
    phase = "resting";
    if (isAgain) later();
  };

  const later = (): void => {
    settling ??= setTimeout(
      () => {
        settling = undefined;
        void now();
      },
      Math.max(settleMs, ranAt + apartMs - Date.now()),
    );
  };

  const isAllowed = (): boolean => isAnyRoot || isLiveRoot();

  const soon = (): void => {
    if (isAllowed()) later();
  };

  const start = (): (() => void) => {
    if (!isAllowed()) return () => undefined;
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
