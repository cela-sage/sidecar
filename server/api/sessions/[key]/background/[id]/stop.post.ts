import { OwnPage } from "~~/server/utils/own-page";
import { Background } from "~~/server/utils/sessions/background";
import type { StopDone } from "~~/shared/types/background";

export default defineEventHandler((event): Promise<StopDone> => {
  OwnPage.demand(event);
  return Background.stop(getRouterParam(event, "key") || "", getRouterParam(event, "id") || "");
});
