import { Blocked } from "~~/server/utils/sessions/blocked";
import type { BlockedRow } from "~~/shared/types/blocked";

export default defineEventHandler((): BlockedRow[] => Blocked.list());
