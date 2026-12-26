import type { ShellRun } from "../types/shell.ts";
import { request, route } from "./request.ts";

const at = (key: string): string => route`/api/sessions/${key}/shell`;

export interface ShellStart {
  command: string;
  message?: string;
}

export const shell = {
  list: (key: string): Promise<ShellRun[]> => request(at(key)),
  start: (key: string, body: ShellStart): Promise<ShellRun> => request(at(key), { body, method: "POST" }),
  stop: ({ id, key }: Pick<ShellRun, "id" | "key">): Promise<void> =>
    request(`${at(key)}${route`/${id}/stop`}`, { method: "POST" }),
};
