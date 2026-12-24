import type { DockSize, DockTab } from "~~/shared/types/dock";
import type { RunGroup } from "~~/shared/types/run";
import { request, route } from "./request.ts";

export interface RunStart extends DockSize {
  config: string;
}

export const run = {
  list: (project: string): Promise<RunGroup[]> => request(route`/api/runs/${project}`),
  start: (project: string, body: RunStart): Promise<DockTab> =>
    request(route`/api/runs/${project}`, { body, method: "POST" }),
};
