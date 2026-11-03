import type { PermissionRule, RuleCheck, RuleList, SavePlace } from "~~/shared/types/rules";

export interface RuleEdit {
  list: RuleList;
  place: SavePlace;
  rule: string;
  at?: number;
}

const urlOf = (key: string, path = ""): string => `/api/sessions/${encodeURIComponent(key)}/rules${path}`;

export const $rules = defineStore(() => {
  const chrome = useChrome();
  const listed = ref<Partial<Record<string, PermissionRule[]>>>({});

  const of = (key: string): PermissionRule[] => listed.value[key] ?? [];

  const keep = (key: string, rules: PermissionRule[]): void => {
    listed.value = { ...listed.value, [key]: rules };
  };

  const refused = (error: unknown): undefined => {
    const reason = failReason(error);
    chrome.toast(reason ? `${reason}, so the rules did not change` : "The rules did not change", "destructive");
    return undefined;
  };

  const load = async (key: string): Promise<void> => {
    const got = await $fetch<{ rules: PermissionRule[] }>(urlOf(key)).catch(() => undefined);
    if (got) keep(key, got.rules);
  };

  const add = async (key: string, body: RuleEdit): Promise<boolean> => {
    const got = await $fetch<{ rules: PermissionRule[] }>(urlOf(key), { body, method: "POST" }).catch(refused);
    if (got) keep(key, got.rules);
    return !!got;
  };

  const remove = async (key: string, body: RuleEdit): Promise<{ at: number } | undefined> => {
    const got = await $fetch<{ at: number; rules: PermissionRule[] }>(urlOf(key), { body, method: "DELETE" }).catch(
      refused,
    );
    if (got) keep(key, got.rules);
    return got;
  };

  const check = (key: string, command: string): Promise<RuleCheck> =>
    $fetch<RuleCheck>(urlOf(key, "/check"), { body: { command }, method: "POST" }).catch(
      (): RuleCheck => ({ answered: false }),
    );

  return { add, check, load, of, remove };
});
