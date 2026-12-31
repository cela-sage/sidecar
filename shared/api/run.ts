import type { DockTab } from "../types/dock.ts";
import type { TerminalSize } from "../types/terminal.ts";
import type { RunGroup } from "../types/run.ts";
import { request, route } from "./request.ts";

export interface RunStart extends TerminalSize {
  config: string;
}

export const run = {
  list: (project: string): Promise<RunGroup[]> => request(route`/api/runs/${project}`),
  start: (project: string, body: RunStart): Promise<DockTab> =>
    request(route`/api/runs/${project}`, { body, method: "POST" }),
};
