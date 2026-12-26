import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { TurnBus } from "./bus.ts";
import { Follows } from "../list/follow.ts";
import { Background } from "../process/background.ts";
import { Arrivals } from "../reach/arrival.ts";

/** Free to be restarted, cleared or given work: no turn open, no words on their way and no move under way. */
export const isIdle = ({ key, status }: LiveSession): boolean => {
  const turn = TurnBus.snapshot()[key];
  return status === "idle" && !turn?.doing && !turn?.asking && !Arrivals.has(key) && !Follows.going(key);
};

/** Idle but for the scripts it left running, which Claude Code counts as busy. */
export const isResting = (session: LiveSession): boolean =>
  isIdle(Background.isOnlyScripts(session.key) ? { ...session, status: "idle" } : session);
