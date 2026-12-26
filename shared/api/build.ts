import type { RunningBuild } from "../types/build.ts";
import { request } from "./request.ts";

export const build = {
  /** The build the server holds now, in the folder this one was served from. */
  latest: (assets: string): Promise<unknown> => request(`${assets}builds/latest.json`, { query: { at: Date.now() } }),
  running: (): Promise<RunningBuild> => request("/api/build"),
};
