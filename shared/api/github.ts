import type { GithubSeen } from "../types/github.ts";
import { request } from "./request.ts";

export const github = {
  view: (of: string): Promise<GithubSeen> => request("/api/github", { query: { of } }),
};
