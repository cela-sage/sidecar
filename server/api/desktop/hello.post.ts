import { DesktopToken } from "~~/server/utils/desktop";
import type { DesktopHello } from "~~/shared/types/desktop";

export default defineEventHandler(async (event): Promise<DesktopHello> => ({ token: await DesktopToken.hello(event) }));
