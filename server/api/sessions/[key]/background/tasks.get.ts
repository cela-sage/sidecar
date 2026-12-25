import { Background } from "~~/server/utils/conversation/process/background";
import { Param, route } from "~~/server/utils/route";
import type { TaskRow } from "~~/shared/types/conversation/background";

export default route({ key: Param }, ({ key }): Promise<TaskRow[]> => Background.settledTasksOf(key));
