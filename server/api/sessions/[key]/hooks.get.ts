import { Hooks } from "~~/server/utils/conversation/config/hooks";
import { Param, route } from "~~/server/utils/route";
import type { HookList } from "~~/shared/types/conversation/hooks";

export default route({ key: Param }, ({ key }): HookList => Hooks.list(key));
