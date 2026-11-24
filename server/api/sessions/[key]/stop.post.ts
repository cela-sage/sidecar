import { OwnPage } from "~~/server/utils/own-page";
import { Lifecycle } from "~~/server/utils/sessions/lifecycle";
import type { Delivery } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<Delivery> => {
  OwnPage.demand(event);
  return Lifecycle.stop(getRouterParam(event, "key") || "");
});
