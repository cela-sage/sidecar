import { TurnBus } from "~~/server/utils/conversation/turn/bus";
import type { Busy } from "~~/shared/utils/conversation/busy";

export default defineEventHandler((): Record<string, Busy> => TurnBus.snapshot());
