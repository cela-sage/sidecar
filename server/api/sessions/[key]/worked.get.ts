import { isKey } from "~~/server/utils/conversation/list/paths";
import { Worked } from "~~/server/utils/conversation/worked/turns";
import { Param, route } from "~~/server/utils/route";
import type { WorkedTurn } from "~~/shared/types/conversation/turn/state";

export default route({ key: Param }, ({ key }): WorkedTurn[] => (isKey(key) ? Worked.of(key) : []));
