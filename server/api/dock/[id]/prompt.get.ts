import { Param, route } from "~~/server/utils/route";
import { SuggestionPrompt } from "~~/server/utils/suggestion/prompt";
import type { DockPrompt } from "~~/shared/types/dock";

export default route({ id: Param }, async ({ id }): Promise<DockPrompt> => ({
  isReady: await SuggestionPrompt.isReady(id),
}));
