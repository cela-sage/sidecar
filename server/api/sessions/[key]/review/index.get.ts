import type { ReviewSnapshot } from "~~/shared/types/review";
import { ReviewShown } from "~~/server/utils/review/snapshot";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, ({ key }): Promise<ReviewSnapshot> => ReviewShown.of(key));
