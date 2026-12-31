import type { DockPrompt, DockTab } from "../types/dock.ts";
import type { TerminalSize } from "../types/terminal.ts";
import type { Suggestion } from "../types/suggestion.ts";
import { request, route } from "./request.ts";

export interface DockShell extends TerminalSize {
  folder?: string;
  project: string;
}

export interface DockSession extends TerminalSize {
  key: string;
  project: string;
  typed?: string;
}

export interface DockSuggest {
  id: string;
  request: string;
  seen: string[];
  signal: AbortSignal;
}

export const dock = {
  close: (id: string): Promise<void> => request(route`/api/dock/${id}/close`, { method: "POST" }),
  isAtPrompt: async (id: string): Promise<boolean> =>
    (await request<DockPrompt>(route`/api/dock/${id}/prompt`)).isReady,
  list: (): Promise<DockTab[]> => request("/api/dock"),
  session: (body: DockSession): Promise<DockTab> => request("/api/dock/session", { body, method: "POST" }),
  shell: (body: DockShell): Promise<DockTab> => request("/api/dock/shell", { body, method: "POST" }),
  suggest: ({ id, request: words, seen, signal }: DockSuggest): Promise<Suggestion> =>
    request(route`/api/dock/${id}/suggest`, { body: { request: words, seen }, method: "POST", signal }),
  stop: (id: string): Promise<void> => request(route`/api/dock/${id}/stop`, { method: "POST" }),
};
