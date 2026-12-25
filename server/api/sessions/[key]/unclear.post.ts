import z from "zod";
import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import { ownRoute, Param, SessionKey } from "~~/server/utils/route";
import type { Moved } from "~~/shared/types/conversation/status";

const Body = z.object({ back: SessionKey });

export default ownRoute({ key: Param, body: Body }, ({ key, body: { back } }): Promise<Moved> => {
  return Lifecycle.unclear({ key, back });
});
