import type { ClaudeSetup, ClaudeState } from "../types/claude.ts";
import type { FeedbackDone } from "../types/conversation/feedback.ts";
import { request } from "./request.ts";

export const claude = {
  check: (): Promise<ClaudeState> => request("/api/claude/check", { method: "POST" }),
  feedback: (text: string): Promise<FeedbackDone> => request("/api/feedback", { body: { text }, method: "POST" }),
  install: (): Promise<ClaudeSetup> => request("/api/claude/install", { method: "POST" }),
  locate: (path: string): Promise<ClaudeSetup> => request("/api/claude/locate", { body: { path }, method: "POST" }),
  restart: (): Promise<ClaudeState> => request("/api/claude/restart", { method: "POST" }),
  setup: (): Promise<ClaudeSetup> => request("/api/claude/setup"),
  state: (): Promise<ClaudeState> => request("/api/claude"),
  update: (): Promise<ClaudeState> => request("/api/claude/update", { method: "POST" }),
};
