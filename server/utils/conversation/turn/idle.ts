import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { TurnBus } from "./bus.ts";
import { Follows } from "../list/follow.ts";

export const isIdle = ({ key, status }: LiveSession): boolean => {
  const turn = TurnBus.snapshot()[key];
  return status === "idle" && !turn?.doing && !turn?.asking && !Follows.going(key);
};
