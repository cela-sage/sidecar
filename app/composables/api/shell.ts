import type { ShellRun } from "~~/shared/types/shell";
import { request, route } from "./request.ts";

const at = (key: string): string => route`/api/sessions/${key}/shell`;

export interface ShellAct {
  id: string;
  key: string;
  verb: "cancel" | "go" | "stop";
}

export const shell = {
  act: ({ id, key, verb }: ShellAct): Promise<void> =>
    request(`${at(key)}${route`/${id}/${verb}`}`, { method: "POST" }),
  list: (key: string): Promise<ShellRun[]> => request(at(key)),
  start: (key: string, body: { cols: number; command: string }): Promise<ShellRun> =>
    request(at(key), { body, method: "POST" }),
};
