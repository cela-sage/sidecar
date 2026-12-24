import type { TaskChanged } from "~~/shared/types/desk";
import type { TicketChat, TicketComment, TicketCommented } from "~~/shared/types/ticket";
import type { ReviewVerdict } from "~~/shared/types/workstream/history";
import type { Priority, TaskState, Tester, TicketLabel } from "~~/shared/types/workstream/state";
import { request, route } from "./request.ts";

export interface TicketSet {
  bug?: boolean;
  label?: TicketLabel;
  priority?: Priority;
  team?: string;
}

export interface TicketMoved {
  reason?: string;
  state: TaskState;
  testing?: Tester[];
}

export const ticket = {
  chat: (slug: string): Promise<TicketChat> => request(route`/api/tasks/${slug}/chat`),
  comment: (slug: string, text: string): Promise<TicketCommented> =>
    request(route`/api/tasks/${slug}/comments`, { body: { text }, method: "POST" }),
  comments: (slug: string): Promise<TicketComment[]> => request(route`/api/tasks/${slug}/comments`),
  file: (body: { project: string; title: string }): Promise<TaskChanged & { slug: string }> =>
    request("/api/tasks", { body, method: "POST" }),
  move: (slug: string, body: TicketMoved): Promise<TaskChanged> =>
    request(route`/api/tasks/${slug}`, { body, method: "PATCH" }),
  remove: (slug: string): Promise<void> => request(route`/api/tasks/${slug}`, { method: "DELETE" }),
  review: (slug: string, body: { note?: string; verdict: ReviewVerdict }): Promise<TaskChanged> =>
    request(route`/api/tasks/${slug}/review`, { body, method: "POST" }),
  say: (slug: string, body: { again: true } | { text: string }): Promise<TicketChat> =>
    request(route`/api/tasks/${slug}/chat`, { body, method: "POST" }),
  set: (slug: string, body: TicketSet): Promise<TaskChanged> =>
    request(route`/api/tasks/${slug}/ticket`, { body, method: "PUT" }),
};
