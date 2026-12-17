import { Seen } from "~~/server/utils/conversation/list/seen";

export default defineEventHandler((): Record<string, number> => Seen.snapshot());
