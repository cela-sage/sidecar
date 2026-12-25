import type { ClaudeState } from "../types/claude.ts";
import type { FeedbackDone } from "../types/conversation/feedback.ts";
import { request } from "./request.ts";

export const claude = {
  check: (): Promise<ClaudeState> => request("/api/claude/check", { method: "POST" }),
  feedback: (text: string): Promise<FeedbackDone> => request("/api/feedback", { body: { text }, method: "POST" }),
  state: (): Promise<ClaudeState> => request("/api/claude"),
  update: (): Promise<ClaudeState> => request("/api/claude/update", { method: "POST" }),
};
