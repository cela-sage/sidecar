import { Models } from "../../utils/models";
import type { ModelList } from "../../../shared/types/models";

export default defineEventHandler((): Promise<ModelList> =>
  Models.listed().catch((error: unknown) => {
    console.error("[models] could not read the model list from the installed claude", error);
    throw createError({ statusCode: 503, statusMessage: "Could not read the model list from Claude Code" });
  }),
);
