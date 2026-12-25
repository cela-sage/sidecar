import type { ConversationSlice } from "~~/server/utils/conversation/turn/chat";
import type { ConversationPage } from "~~/server/utils/conversation/turn/page";
import type { AskClaudeReply, AskClaudeRequest } from "~~/shared/types/ask-claude";
import type { TurnState, WorkedTurn } from "~~/shared/types/board";
import type { ReceiptsSlice } from "~~/shared/types/conversation/receipts";
import type { ResumableList, ResumableRow, ResumeScope } from "~~/shared/types/conversation/resumable";
import type { Spawned, SpawnRequest, Started } from "~~/shared/types/conversation/spawn";
import type {
  ConversationFacts,
  Delivery,
  LiveSession,
  Moved,
  PresenceChange,
  Renamed,
  Retitled,
  StopAllReach,
  StoppedAll,
} from "~~/shared/types/conversation/status";
import type { StoppedRow } from "~~/shared/types/conversation/stopped";
import type { Busy } from "~~/shared/utils/conversation/busy";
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
  /** Asks a blank Claude that has read the conversation, beside it. */
  ask: ({ asked, key, signal }: ConversationAsk): Promise<AskClaudeReply> =>
    request(route`/api/sessions/${key}/ask`, { body: asked, method: "POST", signal }),
  busy: (): Promise<Record<string, Busy>> => request("/api/sessions/busy"),
  clear: (key: string): Promise<Moved> => request(route`/api/sessions/${key}/clear`, { method: "POST" }),
  facts: (key: string): Promise<ConversationFacts> => request(route`/api/sessions/${key}/status`),
  list: (): Promise<LiveSession[]> => request("/api/sessions"),
  live: (key?: string): Promise<LiveSession[]> => request("/api/sessions", { query: { key, scope: "live" } }),
  message: (key: string, body: { reactedTo?: number; slug?: string; text: string }): Promise<Delivery> =>
    request(route`/api/sessions/${key}/message`, { body, method: "POST" }),
  newest: (key: string): Promise<ConversationPage> =>
    request(route`/api/sessions/${key}/conversation`, { query: { page: "newest" } }),
  older: (key: string, before: number): Promise<ConversationPage> =>
    request(route`/api/sessions/${key}/conversation`, { query: { before } }),
  read: (key: string): Promise<ConversationSlice> => request(route`/api/sessions/${key}/conversation`),
  receipts: (key: string): Promise<ReceiptsSlice> => request(route`/api/sessions/${key}/receipts`),
  remove: (key: string): Promise<void> => request(route`/api/sessions/${key}`, { method: "DELETE" }),
  /** Names the agent, where `retitle` names what it works on. */
  rename: (key: string, name: string): Promise<Renamed> =>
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
  sleep: (key: string): Promise<PresenceChange> => request(route`/api/sessions/${key}/kill`, { method: "POST" }),
  spawn: (body: SpawnRequest): Promise<Spawned> => request("/api/spawn", { body, method: "POST" }),
  startChief: (body: { project?: string; text: string }): Promise<Started> =>
    request("/api/assistant", { body, method: "POST" }),
  stop: (key: string): Promise<Delivery> => request(route`/api/sessions/${key}/stop`, { method: "POST" }),
  stopAll: (): Promise<StoppedAll> => request("/api/sessions/stop-all", { method: "POST" }),
  stopAllReach: (): Promise<StopAllReach> => request("/api/sessions/stop-all"),
  stopped: (): Promise<StoppedRow[]> => request("/api/stopped"),
  summary: async (key: string, row?: string): Promise<string> =>
    (await request<{ text: string }>(route`/api/sessions/${key}/summary`, { query: { row } })).text,
  turn: (key: string): Promise<TurnState> => request(route`/api/sessions/${key}/turn`),
  unclear: (key: string, back: string): Promise<Moved> =>
    request(route`/api/sessions/${key}/unclear`, { body: { back }, method: "POST" }),
  unseen: (): Promise<Record<string, number>> => request("/api/sessions/unseen"),
  wake: (key: string): Promise<PresenceChange> => request(route`/api/sessions/${key}/resume`, { method: "POST" }),
  worked: (key: string): Promise<WorkedTurn[]> => request(route`/api/sessions/${key}/worked`),
};
