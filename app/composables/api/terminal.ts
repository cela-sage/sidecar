import type { TerminalState } from "~~/shared/types/events";
import { request } from "./request.ts";

export const terminal = {
  attach: (key: string): Promise<void> => request("/api/attach", { body: { key }, method: "POST" }),
  state: (): Promise<TerminalState> => request("/api/attach"),
};
