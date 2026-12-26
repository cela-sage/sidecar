import type { AccountHeld, LoginMethod } from "../types/account.ts";
import { request } from "./request.ts";

export const account = {
  held: (): Promise<AccountHeld> => request("/api/account"),
  login: (method: LoginMethod): Promise<void> => request("/api/account/login", { body: { method }, method: "POST" }),
  logout: (): Promise<void> => request("/api/account/logout", { method: "POST" }),
};
