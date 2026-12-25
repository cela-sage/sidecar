import z from "zod";
import { Receipts } from "~~/server/utils/conversation/receipts/turns";
import { Param, route } from "~~/server/utils/route";
import type { ReceiptsSlice } from "~~/shared/types/conversation/receipts";

const Query = z.object({ afterTurn: z.coerce.number().positive().catch(0) });

export default route({ key: Param, query: Query }, ({ key, query }): ReceiptsSlice => Receipts.of({ key, ...query }));
