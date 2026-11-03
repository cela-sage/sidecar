import { Account } from "~~/server/utils/account";

export default defineEventHandler(async (): Promise<{ done: true }> => {
  await Account.logout();
  return { done: true };
});
