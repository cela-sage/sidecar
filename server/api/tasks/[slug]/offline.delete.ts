import z from "zod";
import { ChannelOffline } from "~~/server/utils/channel/offline";
import { ownRoute, SessionKey } from "~~/server/utils/route";

const Body = z.object({ key: SessionKey });

export default ownRoute({ body: Body }, ({ body: { key } }): { isKept: boolean } => ({
  isKept: ChannelOffline.keep(key),
}));
