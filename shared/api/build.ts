import type { RunningBuild } from "../types/build.ts";
import { request } from "./request.ts";

export const build = {
  latest: (assets: string): Promise<unknown> => request(`${assets}builds/latest.json`, { query: { at: Date.now() } }),
  running: (): Promise<RunningBuild> => request("/api/build"),
};
