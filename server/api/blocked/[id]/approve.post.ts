import { OwnPage } from "~~/server/utils/own-page";
import { Blocked } from "~~/server/utils/sessions/blocked";
import type { Delivery } from "~~/shared/types/session";

export default defineEventHandler((event): Promise<Delivery> => {
  OwnPage.demand(event);
  return Blocked.approve(getRouterParam(event, "id") ?? "");
});
