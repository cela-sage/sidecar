import type { UserName } from "~~/shared/types/user";
import { request } from "./request.ts";

export const person = {
  rename: (name: string): Promise<void> => request("/api/user", { body: { name }, method: "PUT" }),
  user: (): Promise<UserName> => request("/api/user"),
};
