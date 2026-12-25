import z from "zod";
import { LookPicks } from "~~/server/utils/look/picks";
import { ownRoute, SessionKey } from "~~/server/utils/route";

const Body = z.object({ id: z.string().min(1) });

export default ownRoute({ key: SessionKey, body: Body }, ({ key, body: { id } }): void => LookPicks.pick({ id, key }));
