import type { StopDone, TaskOutput, TaskRow, WorkflowList } from "~~/shared/types/conversation/background";
import { request, route } from "./request.ts";

export interface BackgroundOne {
  id: string;
  key: string;
}

export interface BackgroundOutput extends BackgroundOne {
  /** How much of it is already on screen. */
  from: number;
}

export const background = {
  output: ({ from, id, key }: BackgroundOutput): Promise<TaskOutput> =>
    request(route`/api/sessions/${key}/background/${id}/output`, { query: { from } }),
  shells: (keys: string[]): Promise<Record<string, TaskRow[]>> =>
    request("/api/background/shells", { query: { keys: keys.join(",") } }),
  stop: ({ id, key }: BackgroundOne): Promise<StopDone> =>
    request(route`/api/sessions/${key}/background/${id}/stop`, { method: "POST" }),
  tasks: (key: string): Promise<TaskRow[]> => request(route`/api/sessions/${key}/background/tasks`),
  workflows: (key: string): Promise<WorkflowList> => request(route`/api/sessions/${key}/background/workflows`),
};
