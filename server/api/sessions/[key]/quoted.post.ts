import z from "zod";
import { QuoteStanding } from "~~/server/utils/code/quote";
import { gitCrewOf } from "~~/server/utils/git/route";
import { route, SessionKey } from "~~/server/utils/route";
import type { CodeQuoted } from "~~/shared/types/code";

const Body = z.object({ code: z.string().min(1), path: z.string().min(1) });

export default route({ key: SessionKey, body: Body }, ({ body, key }): Promise<CodeQuoted> =>
  QuoteStanding.of({ ...body, crew: gitCrewOf(key) }),
);
