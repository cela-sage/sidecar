import { Mac } from "~~/server/utils/notice/mac";
import type { MacNotices } from "~~/shared/types/notice";

export default defineEventHandler((): MacNotices => ({ isOn: Mac.isOn() }));
