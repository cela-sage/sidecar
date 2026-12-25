import type { AccountHeld, LoginMethod } from "~~/shared/types/account";
import type { LoginChanged } from "~~/shared/types/events";
import { request } from "./request.ts";

export const account = {
  held: (): Promise<AccountHeld> => request("/api/account"),
  login: (method: LoginMethod): Promise<void> => request("/api/account/login", { body: { method }, method: "POST" }),
  logins: (): Promise<LoginChanged> => request("/api/logins"),
  logout: (): Promise<void> => request("/api/account/logout", { method: "POST" }),
};
