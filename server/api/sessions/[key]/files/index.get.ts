import type { SessionFiles } from "~~/shared/types/file";
import { filesOf } from "~~/server/utils/file/touched";

export default defineEventHandler((event): SessionFiles => filesOf({ key: getRouterParam(event, "key") || "" }));
