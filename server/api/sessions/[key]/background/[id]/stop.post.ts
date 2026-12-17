import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Background } from "~~/server/utils/conversation/process/background";
import type { StopDone } from "~~/shared/types/conversation/background";

export default defineEventHandler((event): Promise<StopDone> => {
  OwnPage.demand(event);
  return Background.stop(getRouterParam(event, "key") || "", getRouterParam(event, "id") || "");
});
