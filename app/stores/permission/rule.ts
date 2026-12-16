import type { PermissionRule, RuleCheck, RuleList, SavePlace } from "~~/shared/types/permission";

export interface RuleEdit {
  list: RuleList;
  place: SavePlace;
  rule: string;
  at?: number;
}

const urlOf = (key: string, path = ""): string => `/api/sessions/${encodeURIComponent(key)}/rules${path}`;

const refusalOf = (error: unknown): { refusal: string } => ({
  refusal: failReason(error) ?? "The rules did not change",
});

export const $rules = defineStore(() => {
  const listed = ref<Partial<Record<string, PermissionRule[]>>>({});

  const of = (key: string): PermissionRule[] => listed.value[key] ?? [];

  const keep = (key: string, rules: PermissionRule[]): void => {
    listed.value = { ...listed.value, [key]: rules };
  };

  const load = async (key: string): Promise<void> => {
    const got = await $fetch<{ rules: PermissionRule[] }>(urlOf(key)).catch(() => undefined);
    if (got) keep(key, got.rules);
  };

  const add = async (key: string, body: RuleEdit): Promise<string | undefined> => {
    const got = await $fetch<{ rules: PermissionRule[] }>(urlOf(key), { body, method: "POST" }).catch(refusalOf);
    if ("refusal" in got) return got.refusal;
    keep(key, got.rules);
    return undefined;
  };

  const remove = async (key: string, body: RuleEdit): Promise<{ at: number } | { refusal: string }> => {
    const got = await $fetch<{ at: number; rules: PermissionRule[] }>(urlOf(key), { body, method: "DELETE" }).catch(
      refusalOf,
    );
    if ("refusal" in got) return got;
    keep(key, got.rules);
    return got;
  };

  const check = (key: string, command: string): Promise<RuleCheck> =>
    $fetch<RuleCheck>(urlOf(key, "/check"), { body: { command }, method: "POST" }).catch((): RuleCheck => ({
      answered: false,
    }));

  return { add, check, load, of, remove };
});
