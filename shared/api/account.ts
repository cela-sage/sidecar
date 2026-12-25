import type { AccountHeld, LoginMethod } from "../types/account.ts";
import type { LoginChanged } from "../types/events.ts";
import { request } from "./request.ts";

export const account = {
  held: (): Promise<AccountHeld> => request("/api/account"),
  login: (method: LoginMethod): Promise<void> => request("/api/account/login", { body: { method }, method: "POST" }),
  logins: (): Promise<LoginChanged> => request("/api/logins"),
  logout: (): Promise<void> => request("/api/account/logout", { method: "POST" }),
};
