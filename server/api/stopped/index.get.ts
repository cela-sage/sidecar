import { Stopped } from "~~/server/utils/conversation/turn/stopped";
import type { StoppedRow } from "~~/shared/types/conversation/stopped";

export default defineEventHandler((): StoppedRow[] => Stopped.list("connection"));
