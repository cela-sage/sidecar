export type RunSource = "package.json" | "Makefile" | "assistant";

export const RunStatus = ["running", "passed", "failed", "stopped"] as const;
export type RunStatus = (typeof RunStatus)[number];

export interface RunConfig {
  id: string;
  name: string;
  command: string;
  shown: string;
  folder: string;
  source: RunSource;
  repo?: string;
}

export type RunCommand = Pick<RunConfig, "id" | "name" | "command" | "folder">;

export interface RunGroup {
  source: RunSource;
  repo?: string;
  configs: RunConfig[];
}
