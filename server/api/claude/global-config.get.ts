import { GlobalConfig } from "~~/server/utils/claude/global-config";
import { route } from "~~/server/utils/route";
import type { GlobalConfigState } from "~~/shared/types/claude";

export default route({}, (): GlobalConfigState => ({ isOn: GlobalConfig.isOn() }));
