import type { DockSize, DockTab } from "~~/shared/types/dock";
import { request, route } from "./request.ts";

export interface DockShell extends DockSize {
  folder?: string;
  project: string;
}

export interface DockSession extends DockSize {
  key: string;
  project: string;
  typed?: string;
  window?: string;
}

const closing = (id: string): string => route`/api/dock/${id}/close`;

export const dock = {
  close: (id: string): Promise<void> => request(closing(id), { method: "POST" }),
  /** Closes it from a window that is going away, which is past waiting for an answer. */
  leave: async (id: string): Promise<boolean> => navigator.sendBeacon(closing(id)),
  list: (): Promise<DockTab[]> => request("/api/dock"),
  session: (body: DockSession): Promise<DockTab> => request("/api/dock/session", { body, method: "POST" }),
  shell: (body: DockShell): Promise<DockTab> => request("/api/dock/shell", { body, method: "POST" }),
  stop: (id: string): Promise<void> => request(route`/api/dock/${id}/stop`, { method: "POST" }),
};
