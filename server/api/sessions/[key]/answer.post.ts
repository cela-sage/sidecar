import z from "zod";
import { Asked } from "~~/server/utils/question/record";
import { route } from "~~/server/utils/route";

const Body = z.looseObject({ id: z.string().min(1) });

export default route({ body: Body }, ({ body }): void => Asked.heard(body.id, body));
