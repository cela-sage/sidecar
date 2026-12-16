import { join } from "node:path";
import z, { type ZodType } from "zod";
import { configRoot } from "../../../lib/sidecar/paths.ts";
import type {
  PermissionRule,
  RuleCheck,
  RuleList,
  RulePlace,
  RuleVerdict,
  SavePlace,
} from "../../../shared/types/permission.ts";
import { Asked } from "../question/record.ts";
import { SettingsFile, type SettingsObject } from "../conversation/config/settings-file.ts";
import { isObject } from "../../../lib/text.ts";

const LISTS = ["allow", "ask", "deny"] as const satisfies RuleList[];
const PLACES: RulePlace[] = ["managed", "local", "project", "user"];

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
  isObject(permissions) ? { ...permissions } : {};

const namesIn = (permissions: Record<string, unknown>, list: RuleList): unknown[] => {
  const rules = permissions[list];
  return Array.isArray(rules) ? Array.from<unknown>(rules) : [];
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
    if (rules.includes(rule)) return settings;
    rules.splice(at ?? rules.length, 0, rule);
    return { ...settings, permissions: { ...permissions, [list]: rules } };
  });

const remove = ({ cwd, list, place, rule }: RuleChange): number => {
  let at = 0;
  SettingsFile.update(fileOf(place, cwd), (settings) => {
    const permissions = permissionsOf(settings);
    const rules = namesIn(permissions, list);
    if (!rules.includes(rule)) return settings;
    at = rules.indexOf(rule);
    rules.splice(at, 1);
    const kept = SettingsFile.merged(permissions, { [list]: rules.length ? rules : undefined });
    return SettingsFile.merged(settings, { permissions: Object.keys(kept).length ? kept : undefined });
  });
  return at;
};

const Verdict: ZodType<RuleVerdict> = z.object({ decision: z.enum(LISTS), rule: z.string().optional() });

export interface RuleCheckOptions {
  key: string;
  cwd: string;
  command: string;
}

const check = async ({ key, cwd, command }: RuleCheckOptions): Promise<RuleCheck> => {
  const { answer: verdict } = await Asked.session({ key, name: "sidecar-rule-check", args: command, schema: Verdict });
  if (!verdict) return { answered: false };
  const found = of(cwd).find((one) => one.list === verdict.decision && one.rule === verdict.rule);
  return { answered: true, ...verdict, ...(found ? { place: found.place } : {}) };
};

export const Rules = { add, check, fileOf, of, remove };
