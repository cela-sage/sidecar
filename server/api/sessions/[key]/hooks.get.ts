import { Hooks } from "~~/server/utils/conversation/config/hooks";
import type { HookList } from "~~/shared/types/conversation/hooks";

export default defineEventHandler((event): HookList => Hooks.list(getRouterParam(event, "key") || ""));
