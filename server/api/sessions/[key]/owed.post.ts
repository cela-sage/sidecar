import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Owed } from "~~/server/utils/conversation/reach/owed";
import { Param, route } from "~~/server/utils/route";
import type { OwedAnswer } from "~~/shared/types/conversation/sent";

const Body = z.object({ words: z.array(z.object({ at: z.number(), note: z.string().optional() })) });

export default route({ key: Param, body: Body }, ({ key, body: { words } }): OwedAnswer =>
  isKey(key) ? Owed.of(key, words) : {},
);
