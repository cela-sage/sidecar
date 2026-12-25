import type { Delivery } from "../types/conversation/status.ts";
import type { BlockedRow, PermissionRule, RuleCheck, RuleList, SavePlace } from "../types/permission.ts";
import { request, route } from "./request.ts";

export interface RuleEdit {
  list: RuleList;
  place: SavePlace;
  rule: string;
  at?: number;
}

export interface RulesSaid {
  rules: PermissionRule[];
  isAtNextWake?: boolean;
}

export interface RuleRemoved extends RulesSaid {
  at: number;
}

const rulesOf = (key: string): string => route`/api/sessions/${key}/rules`;

export const permission = {
  addRule: (key: string, body: RuleEdit): Promise<RulesSaid> => request(rulesOf(key), { body, method: "POST" }),
  approve: (id: string): Promise<Delivery> => request(route`/api/blocked/${id}/approve`, { method: "POST" }),
  blocked: (): Promise<BlockedRow[]> => request("/api/blocked"),
  check: (key: string, command: string): Promise<RuleCheck> =>
    request(`${rulesOf(key)}/check`, { body: { command }, method: "POST" }),
  dismiss: (id: string): Promise<void> => request(route`/api/blocked/${id}/dismiss`, { method: "POST" }),
  removeRule: (key: string, body: RuleEdit): Promise<RuleRemoved> => request(rulesOf(key), { body, method: "DELETE" }),
  rules: async (key: string): Promise<PermissionRule[]> => (await request<RulesSaid>(rulesOf(key))).rules,
};
