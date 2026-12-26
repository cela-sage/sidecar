import { Seen } from "~~/server/utils/conversation/list/seen";
import type { Unseen } from "~~/shared/types/events";

export default defineEventHandler((): Record<string, Unseen> => Seen.snapshot());
