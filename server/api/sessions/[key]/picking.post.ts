import z from "zod";
import { ModelPicks } from "~~/server/utils/model/pick";
import { route, SessionKey } from "~~/server/utils/route";

const Body = z.object({ isPicking: z.boolean() });

export default route({ key: SessionKey, body: Body }, ({ key, body: { isPicking } }): void =>
  isPicking ? ModelPicks.begin(key) : ModelPicks.end(key),
);
