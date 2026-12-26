import { Power } from "~~/server/utils/power";
import type { ConfigSwitch } from "~~/shared/types/config";

export default defineEventHandler((): ConfigSwitch => Power.awake());
