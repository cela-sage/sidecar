import z from "zod";
import { Resumable } from "~~/server/utils/conversation/process/resumable";
import { Param, route } from "~~/server/utils/route";
import type { ResumableRow } from "~~/shared/types/conversation/resumable";

const Query = z.object({ words: z.string().min(1) });

export default route({ key: Param, query: Query }, ({ key, query: { words } }): Promise<ResumableRow | undefined> =>
  Resumable.exact(key, words),
);
