import z from "zod";
import { FileReach } from "~~/server/utils/file/reach";
import { Param, route } from "~~/server/utils/route";
import type { FileContent } from "~~/shared/types/file";

const Query = z.object({ path: z.string().default("") });

export default route({ key: Param, query: Query }, ({ key, query }): FileContent =>
  FileReach.contentOf({ key, ...query }),
);
