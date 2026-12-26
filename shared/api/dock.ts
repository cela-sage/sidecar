import type { DockSize, DockTab } from "../types/dock.ts";
import { request, route } from "./request.ts";

export interface DockShell extends DockSize {
  folder?: string;
  project: string;
}

export interface DockSession extends DockSize {
  key: string;
  project: string;
  typed?: string;
}

export const dock = {
  close: (id: string): Promise<void> => request(route`/api/dock/${id}/close`, { method: "POST" }),
  list: (): Promise<DockTab[]> => request("/api/dock"),
  session: (body: DockSession): Promise<DockTab> => request("/api/dock/session", { body, method: "POST" }),
  shell: (body: DockShell): Promise<DockTab> => request("/api/dock/shell", { body, method: "POST" }),
  stop: (id: string): Promise<void> => request(route`/api/dock/${id}/stop`, { method: "POST" }),
};
