import { Stopped } from "~~/server/utils/sessions/stopped";
import type { StoppedRow } from "~~/shared/types/stopped";

export default defineEventHandler((): StoppedRow[] => Stopped.list());
