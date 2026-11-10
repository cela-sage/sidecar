import type { LiveSession } from "../../../shared/types/session.ts";
import { TurnBus } from "./busy.ts";
import { Follows } from "./follows.ts";

export const isIdle = ({ key, status }: LiveSession): boolean => {
  const turn = TurnBus.snapshot()[key];
  return status === "idle" && !turn?.doing && !turn?.asking && !Follows.going(key);
};
