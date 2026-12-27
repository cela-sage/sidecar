import z from "zod";
import { Originals } from "~~/server/utils/attachment/original";
import { ownRoute } from "~~/server/utils/route";
import type { AttachedFile } from "~~/shared/types/file";

const Body = z.object({ path: z.string().startsWith("/") });

export default ownRoute({ body: Body }, ({ body }): Promise<AttachedFile> => Originals.attach(body.path));
