import { Closing } from "~~/server/utils/closing";
import type { StillNeeded } from "~~/shared/types/desktop";

export default defineEventHandler((): Promise<StillNeeded> => Closing.stillNeeded());
