import { Blocked } from "~~/server/utils/permission/blocked";

export default defineEventHandler((event): void => {
  Blocked.settled(getRouterParam(event, "key") ?? "");
});
