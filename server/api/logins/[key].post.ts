import { OpenLogins } from "~~/server/utils/account";

export default defineEventHandler((event): { waiting: boolean } => {
  const key = getRouterParam(event, "key") || "";
  if (!/^[0-9a-f]{8}$/.test(key)) {
    setResponseStatus(event, 400);
    return { waiting: false };
  }
  OpenLogins.need(key);
  return { waiting: true };
});
