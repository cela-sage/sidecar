import type { Confirmed, Killed, OfflineStates, Resumed } from "~~/shared/types/channel";
import type { LeadJoined, TaskAssigned, TaskDescribed } from "~~/shared/types/desk";
import type { HistoryEntry, TaskDecided, TaskStands } from "~~/shared/types/workstream/history";
import type { TaskState } from "~~/shared/types/workstream/state";
import { request, route } from "./request.ts";

/** An answer to what a workstream asks: one of its options, or words. */
export type Decision = { option: number } | { text: string };

export const workstream = {
  decide: (slug: string, body: Decision & { thread: string }): Promise<TaskDecided> =>
    request(route`/api/tasks/${slug}/decide`, { body, method: "POST" }),
  describe: (slug: string, description: string): Promise<TaskDescribed> =>
    request(route`/api/tasks/${slug}/description`, { body: { description }, method: "PUT" }),
  history: async (slug: string): Promise<HistoryEntry[]> =>
    (await request<{ entries: HistoryEntry[] }>(route`/api/tasks/${slug}/history`)).entries,
  join: (slug: string, key: string): Promise<LeadJoined> =>
    request(route`/api/tasks/${slug}/lead`, { body: { key }, method: "POST" }),
  keepAwake: (slug: string, key: string): Promise<void> =>
    request(route`/api/tasks/${slug}/offline`, { body: { key }, method: "DELETE" }),
  kill: (slug: string): Promise<Killed> => request(route`/api/tasks/${slug}/kill`, { method: "POST" }),
  leave: (slug: string, key: string): Promise<void> =>
    request(route`/api/tasks/${slug}/lead`, { method: "DELETE", query: { key } }),
  move: (slug: string, state: TaskState): Promise<TaskAssigned> =>
    request(route`/api/tasks/${slug}`, { body: { state }, method: "PATCH" }),
  offline: (slug: string): Promise<OfflineStates> => request(route`/api/tasks/${slug}/offline`),
  putToSleep: (slug: string, key: string): Promise<Confirmed> =>
    request(route`/api/tasks/${slug}/offline`, { body: { key }, method: "POST" }),
  rename: (slug: string, title: string): Promise<object> =>
    request(route`/api/tasks/${slug}`, { body: { title }, method: "PATCH" }),
  resume: (slug: string, keys: string[]): Promise<Resumed> =>
    request(route`/api/tasks/${slug}/resume`, { body: { keys }, method: "POST" }),
  stands: async (slug: string): Promise<TaskStands | undefined> =>
    (await request<{ stands?: TaskStands }>(route`/api/tasks/${slug}/stands`)).stands,
};
