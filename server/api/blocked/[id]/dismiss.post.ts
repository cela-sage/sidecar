import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Blocked } from "~~/server/utils/permission/blocked";

export default defineEventHandler((event): void => {
  OwnPage.demand(event);
  Blocked.dismiss(getRouterParam(event, "id") ?? "");
});
