import { Blocked } from "~~/server/utils/sessions/blocked";

export default defineEventHandler((event): void => {
  Blocked.settled(getRouterParam(event, "key") ?? "");
});
