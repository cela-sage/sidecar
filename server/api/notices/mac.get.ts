import { Mac } from "~~/server/utils/notice/mac";
import type { ConfigSwitch } from "~~/shared/types/config";

export default defineEventHandler((): ConfigSwitch => ({ isOn: Mac.isOn() }));
