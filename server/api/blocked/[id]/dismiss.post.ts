import { OwnPage } from "~~/server/utils/own-page";
import { Blocked } from "~~/server/utils/sessions/blocked";

export default defineEventHandler((event): void => {
  OwnPage.demand(event);
  Blocked.dismiss(getRouterParam(event, "id") ?? "");
});
