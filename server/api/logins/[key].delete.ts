import { OpenLogins } from "~~/server/utils/sessions/logins";

export default defineEventHandler((event): { waiting: false } => {
  OpenLogins.settle(getRouterParam(event, "key") || "");
  return { waiting: false };
});
