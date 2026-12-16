import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Lifecycle } from "~~/server/utils/conversation/process/lifecycle";
import type { Delivery } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<Delivery> => {
  OwnPage.demand(event);
  return Lifecycle.stop(getRouterParam(event, "key") || "");
});
