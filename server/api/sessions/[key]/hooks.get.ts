import { Hooks } from "~~/server/utils/sessions/hooks";
import type { HookList } from "~~/shared/types/hooks";

export default defineEventHandler((event): HookList => Hooks.list(getRouterParam(event, "key") || ""));
