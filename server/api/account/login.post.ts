import z from "zod";
import { Account } from "~~/server/utils/account";
import { route } from "~~/server/utils/route";
import { LoginMethod } from "~~/shared/types/account";

const Body = z.object({ method: z.enum(LoginMethod) });

export default route({ body: Body }, ({ body: { method } }): { started: true } => {
  Account.login(method);
  return { started: true };
});
