import type { MemoryChange, MemoryLine } from "../types/person.ts";
import type { UserName } from "../types/user.ts";
import { request, route } from "./request.ts";

export const person = {
  amend: (key: string, changes: MemoryChange[]): Promise<MemoryLine[]> =>
    request(route`/api/sessions/${key}/memory`, { body: { changes }, method: "PATCH" }),
  memory: (key: string): Promise<MemoryLine[]> => request(route`/api/sessions/${key}/memory`),
  rename: (name: string): Promise<void> => request("/api/user", { body: { name }, method: "PUT" }),
  user: (): Promise<UserName> => request("/api/user"),
};
