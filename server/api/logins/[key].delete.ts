import { OpenLogins } from "~~/server/utils/account";

export default defineEventHandler((event): { waiting: false } => {
  OpenLogins.settle(getRouterParam(event, "key") || "");
  return { waiting: false };
});
