import z from "zod";
import { WindowLog } from "~~/server/utils/log";
import { ownRoute } from "~~/server/utils/route";
import { WindowEntry } from "~~/shared/types/log";

const MOST = 200;
// The window tells again what was refused, so what cannot be read is passed over.
const Body = z.array(WindowEntry.optional().catch(undefined)).max(MOST).catch([]);

export default ownRoute({ body: Body }, ({ body }): void => WindowLog.tell(body.filter((one) => !!one)));
