import { Blocked } from "~~/server/utils/permission/blocked";
import type { BlockedRow } from "~~/shared/types/permission";

export default defineEventHandler((): BlockedRow[] => Blocked.list());
