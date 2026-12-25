import type { ClaudeState } from "~~/shared/types/claude";
import type { FeedbackDone } from "~~/shared/types/conversation/feedback";
import { request } from "./request.ts";

export const claude = {
  check: (): Promise<ClaudeState> => request("/api/claude/check", { method: "POST" }),
  feedback: (text: string): Promise<FeedbackDone> => request("/api/feedback", { body: { text }, method: "POST" }),
  state: (): Promise<ClaudeState> => request("/api/claude"),
  update: (): Promise<ClaudeState> => request("/api/claude/update", { method: "POST" }),
};
