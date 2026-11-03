import z from "zod";
import { Account } from "~~/server/utils/account";
import { LoginMethod } from "~~/shared/types/account";

const Body = z.object({ method: z.enum(LoginMethod) });

export default defineEventHandler(async (event): Promise<{ started: true }> => {
  const { method } = await readValidatedBody(event, (raw) => Body.parse(raw));
  Account.login(method);
  return { started: true };
});
