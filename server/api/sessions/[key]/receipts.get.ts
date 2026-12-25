import z from "zod";
import { receiptsOf } from "~~/server/utils/conversation/turn/receipts";
import { Param, route } from "~~/server/utils/route";
import type { ReceiptsSlice } from "~~/shared/types/conversation/receipts";

const Query = z.object({ afterTurn: z.coerce.number().positive().catch(0) });

export default route({ key: Param, query: Query }, ({ key, query }): ReceiptsSlice => receiptsOf({ key, ...query }));
