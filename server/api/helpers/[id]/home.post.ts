import { OwnPage } from "~~/server/utils/artifact/own-page";
import { HelperHome } from "~~/server/utils/helper/home";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Helper } from "~~/shared/types/helper";

export default defineEventHandler((event): Helper => {
  OwnPage.demand(event);
  try {
    return HelperHome.dismiss(getRouterParam(event, "id") ?? "");
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
