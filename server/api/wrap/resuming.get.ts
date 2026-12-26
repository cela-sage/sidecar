import { WrapUp } from "~~/server/utils/wrap";
import type { ConfigSwitch } from "~~/shared/types/config";

export default defineEventHandler((): ConfigSwitch => ({ isOn: WrapUp.isResuming() }));
