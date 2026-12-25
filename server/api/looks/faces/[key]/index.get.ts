import z from "zod";
import { LookPicks } from "~~/server/utils/look/picks";
import { route, SessionKey } from "~~/server/utils/route";
import type { FacePicks } from "~~/shared/types/look";

const Query = z.object({ rows: z.coerce.number().int().min(1).max(12).default(1) });

export default route({ key: SessionKey, query: Query }, ({ key, query: { rows } }): FacePicks =>
  LookPicks.of({ key, rows }),
);
