import type { ConversationSlice } from "../../server/utils/conversation/turn/chat.ts";
import type { ConversationPage, PagePlace } from "../../server/utils/conversation/turn/page.ts";
import type { AskClaudeReply, AskClaudeRequest } from "../types/ask-claude.ts";
import type { CodeQuoted } from "../types/code.ts";
import type { TurnState, WorkedTurn } from "../types/conversation/turn/state.ts";
import type { ReceiptsSlice } from "../types/conversation/receipts.ts";
import type { ResumableList, ResumableRow, ResumeScope } from "../types/conversation/resumable.ts";
import type { Spawned, SpawnRequest, Started } from "../types/conversation/spawn.ts";
import type {
  AgentRenamed,
  ConversationFacts,
  Delivery,
  LiveSession,
  Moved,
  PresenceChange,
  Retitled,
} from "../types/conversation/status.ts";
import type { StoppedRow } from "../types/conversation/stopped.ts";
import type { Unseen } from "../types/events.ts";
import type { Busy } from "../utils/conversation/busy.ts";
import { request, route } from "./request.ts";

export interface ConversationAsk {
  asked: AskClaudeRequest;
  key: string;
  signal: AbortSignal;
}

export interface ResumableAsk {
  from?: number;
  query: string;
  scope: ResumeScope;
}

export const conversation = {
  ask: ({ asked, key, signal }: ConversationAsk): Promise<AskClaudeReply> =>
    request(route`/api/sessions/${key}/ask`, { body: asked, method: "POST", signal }),
  busy: (): Promise<Record<string, Busy>> => request("/api/sessions/busy"),
  clear: (key: string): Promise<Moved> => request(route`/api/sessions/${key}/clear`, { method: "POST" }),
  facts: (key: string): Promise<ConversationFacts> => request(route`/api/sessions/${key}/status`),
  list: (): Promise<LiveSession[]> => request("/api/sessions"),
  message: (key: string, body: { slug?: string; text: string }): Promise<Delivery> =>
    request(route`/api/sessions/${key}/message`, { body, method: "POST" }),
  names: (): Promise<Record<string, string>> => request("/api/sessions/names"),
  newest: (key: string): Promise<ConversationPage> =>
    request(route`/api/sessions/${key}/conversation`, { query: { page: "newest" } }),
  older: ({ at, key }: PagePlace): Promise<ConversationPage> =>
    request(route`/api/sessions/${key}/conversation`, { query: { before: at } }),
  quoted: (key: string, body: { code: string; path: string }): Promise<CodeQuoted> =>
    request(route`/api/sessions/${key}/quoted`, { body, method: "POST" }),
  read: (key: string): Promise<ConversationSlice> => request(route`/api/sessions/${key}/conversation`),
  receipts: (key: string): Promise<ReceiptsSlice> => request(route`/api/sessions/${key}/receipts`),
  remove: (key: string): Promise<void> => request(route`/api/sessions/${key}`, { method: "DELETE" }),
  rename: (key: string, name: string): Promise<AgentRenamed> =>
    request(route`/api/sessions/${key}`, { body: { name }, method: "PATCH" }),
  respawn: (key: string): Promise<Moved> => request(route`/api/sessions/${key}/respawn`, { method: "POST" }),
  restart: (key: string): Promise<PresenceChange> => request(route`/api/sessions/${key}/restart`, { method: "POST" }),
  resumable: (key: string, query: ResumableAsk): Promise<ResumableList> =>
    request(route`/api/sessions/${key}/resumable`, { query }),
  resumableNamed: (key: string, words: string): Promise<ResumableRow | undefined> =>
    request(route`/api/sessions/${key}/resumable/exact`, { query: { words } }),
  retitle: (key: string, title: string): Promise<Retitled> =>
    request(route`/api/sessions/${key}`, { body: { title }, method: "PATCH" }),
  rewind: (key: string, id: string): Promise<void> =>
    request(route`/api/sessions/${key}/rewind`, { body: { id }, method: "POST" }),
  see: (key: string, endedAt: number): Promise<void> =>
    request(route`/api/sessions/${key}/seen`, { body: { endedAt }, method: "POST" }),
  some: (keys: string[]): Promise<LiveSession[]> => request("/api/sessions", { query: { only: keys.join(",") } }),
  sleep: (key: string): Promise<PresenceChange> => request(route`/api/sessions/${key}/kill`, { method: "POST" }),
  spawn: (body: SpawnRequest): Promise<Spawned> => request("/api/spawn", { body, method: "POST" }),
  startLasting: (body: { project?: string; text: string }): Promise<Started> =>
    request("/api/assistant", { body, method: "POST" }),
  stop: (key: string): Promise<Delivery> => request(route`/api/sessions/${key}/stop`, { method: "POST" }),
  stopped: (): Promise<StoppedRow[]> => request("/api/stopped"),
  summary: async (key: string, row?: string): Promise<string> =>
    (await request<{ text: string }>(route`/api/sessions/${key}/summary`, { query: { row } })).text,
  turn: (key: string): Promise<TurnState> => request(route`/api/sessions/${key}/turn`),
  unclear: (key: string, back: string): Promise<Moved> =>
    request(route`/api/sessions/${key}/unclear`, { body: { back }, method: "POST" }),
  unseen: (): Promise<Record<string, Unseen>> => request("/api/sessions/unseen"),
  wake: (key: string): Promise<PresenceChange> => request(route`/api/sessions/${key}/resume`, { method: "POST" }),
  worked: (key: string): Promise<WorkedTurn[]> => request(route`/api/sessions/${key}/worked`),
};
