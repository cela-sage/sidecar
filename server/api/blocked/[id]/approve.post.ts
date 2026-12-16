import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Blocked } from "~~/server/utils/permission/blocked";
import type { Delivery } from "~~/shared/types/conversation/status";

export default defineEventHandler((event): Promise<Delivery> => {
  OwnPage.demand(event);
  return Blocked.approve(getRouterParam(event, "id") ?? "");
});
