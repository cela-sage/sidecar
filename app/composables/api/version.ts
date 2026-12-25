import type {
  ConversationVersions,
  FileDiff,
  RestoreResult,
  VersionContent,
  VersionPair,
} from "~~/shared/types/version";
import { request, route } from "./request.ts";

export interface VersionSpan {
  from: number;
  path: string;
  to: number;
}

export interface VersionRestore {
  force?: boolean;
  path: string;
  turn: number;
}

export const version = {
  diff: (key: string, query: VersionSpan): Promise<FileDiff> =>
    request(route`/api/sessions/${key}/versions/diff`, { query }),
  list: (key: string, path?: string): Promise<ConversationVersions> =>
    request(route`/api/sessions/${key}/versions`, { query: { path } }),
  pair: (key: string, query: VersionSpan): Promise<VersionPair> =>
    request(route`/api/sessions/${key}/versions/pair`, { query }),
  read: (key: string, query: { path: string; turn: number }): Promise<VersionContent> =>
    request(route`/api/sessions/${key}/versions/content`, { query }),
  restore: (key: string, body: VersionRestore): Promise<RestoreResult> =>
    request(route`/api/sessions/${key}/versions/restore`, { body, method: "POST" }),
};
