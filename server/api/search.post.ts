import z from "zod";
import { route } from "~~/server/utils/route";
import { Search } from "~~/server/utils/search";
import { SearchMode, type SearchAnswer } from "~~/shared/types/search";

const Ask = z.object({ q: z.string(), mode: z.enum(SearchMode).optional() });

export default route({ body: Ask }, ({ body }): Promise<SearchAnswer> => Search.query(body));
