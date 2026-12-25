import z from "zod";
import { DomainLooks } from "~~/server/utils/look/domain";
import { ownRoute, Param } from "~~/server/utils/route";
import { Palette } from "~~/shared/utils/look";

const Body = z.object({ color: z.enum(Palette.COLORS) });

export default ownRoute({ slug: Param, body: Body }, ({ slug, body: { color } }): void => {
  DomainLooks.paint({ color, slug });
});
