import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type {
  PermissionRule,
  RuleCheck,
  RuleList,
  RulePlace,
  RuleVerdict,
  SavePlace,
} from "../../../shared/types/rules.ts";
import { deliver } from "./inbox.ts";
import { SettingsFile, type SettingsObject } from "./settings-file.ts";

const LISTS: RuleList[] = ["allow", "ask", "deny"];
const PLACES: RulePlace[] = ["managed", "local", "project", "user"];
const CHECK_MS = 4000;

const MANAGED =
  process.platform === "darwin"
    ? "/Library/Application Support/ClaudeCode/managed-settings.json"
    : "/etc/claude-code/managed-settings.json";

const fileOf = (place: RulePlace, cwd: string): string => {
  if (place === "managed") return MANAGED;
  if (place === "user") return join(configRoot(), "settings.json");
  return join(cwd, ".claude", place === "project" ? "settings.json" : "settings.local.json");
};

const permissionsOf = ({ permissions }: SettingsObject): Record<string, unknown> =>
  typeof permissions === "object" && permissions ? { ...permissions } : {};

const namesIn = (permissions: Record<string, unknown>, list: RuleList): unknown[] => {
  const rules = permissions[list];
  return Array.isArray(rules) ? [...(rules as unknown[])] : [];
};

const readable = (place: RulePlace, cwd: string): SettingsObject => {
  try {
    return SettingsFile.read(fileOf(place, cwd));
  } catch {
    return {};
  }
};

const of = (cwd: string): PermissionRule[] =>
  PLACES.flatMap((place) => {
    const permissions = permissionsOf(readable(place, cwd));
    return LISTS.flatMap((list) =>
      namesIn(permissions, list).flatMap((rule) => (typeof rule === "string" ? [{ list, place, rule }] : [])),
    );
  });

export interface RuleChange {
  cwd: string;
  list: RuleList;
  place: SavePlace;
  rule: string;
  at?: number;
}

const add = ({ cwd, list, place, rule, at }: RuleChange): void =>
  SettingsFile.update(fileOf(place, cwd), (settings) => {
    const permissions = permissionsOf(settings);
    const rules = namesIn(permissions, list);
    if (rules.includes(rule)) return;
    rules.splice(at ?? rules.length, 0, rule);
    settings.permissions = { ...permissions, [list]: rules };
  });

const remove = ({ cwd, list, place, rule }: RuleChange): number => {
  let at = 0;
  SettingsFile.update(fileOf(place, cwd), (settings) => {
    const permissions = permissionsOf(settings);
    const rules = namesIn(permissions, list);
    if (!rules.includes(rule)) return;
    at = rules.indexOf(rule);
    rules.splice(at, 1);
    SettingsFile.put(permissions, list, rules.length ? rules : undefined);
    SettingsFile.put(settings, "permissions", Object.keys(permissions).length ? permissions : undefined);
  });
  return at;
};

const waiting = new Map<string, (verdict: RuleVerdict) => void>();

const heard = (id: string, verdict: RuleVerdict): void => waiting.get(id)?.(verdict);

// An older mod prints a not-run row for a command it doesn't know, where an unknown control would land as words for Claude.
const RULE_CHECK = "sidecar-rule-check";

const check = async (key: string, cwd: string, command: string): Promise<RuleCheck> => {
  const id = randomUUID();
  const answer = new Promise<RuleVerdict | undefined>((resolve) => {
    const timer = setTimeout(() => resolve(undefined), CHECK_MS);
    waiting.set(id, (verdict) => {
      clearTimeout(timer);
      resolve(verdict);
    });
  });
  const text = JSON.stringify({ do: "command", name: RULE_CHECK, args: `${id} ${command}` });
  const sent = await deliver({ key, canWake: false, text });
  const verdict = sent.delivered ? await answer : undefined;
  waiting.delete(id);
  if (!verdict) return { answered: false };
  const found = of(cwd).find((one) => one.list === verdict.decision && one.rule === verdict.rule);
  return { answered: true, ...verdict, ...(found ? { place: found.place } : {}) };
};

export const Rules = { add, check, heard, of, remove };
