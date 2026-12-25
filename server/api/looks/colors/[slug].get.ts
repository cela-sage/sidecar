import { DomainLooks } from "~~/server/utils/look/domain";
import { Param, route } from "~~/server/utils/route";
import type { ColorPicks } from "~~/shared/types/look";

export default route({ slug: Param }, ({ slug }): ColorPicks => DomainLooks.colors(slug));
