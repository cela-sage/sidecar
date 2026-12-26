import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Seen } from "~~/server/utils/conversation/list/seen";
import { Param, route } from "~~/server/utils/route";
import { Unsaid } from "~~/shared/utils/conversation/unsaid";

const Body = z.object({ endedAt: z.number() });

export default route({ key: Param, body: Body }, ({ key, body: { endedAt }, event }): void => {
  if (!isKey(key) && !Unsaid.is(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  Seen.see(key, endedAt);
  setResponseStatus(event, 204);
});
