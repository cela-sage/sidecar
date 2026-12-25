import type { PermissionRule, RuleCheck } from "~~/shared/types/permission";
import type { RuleEdit } from "~/composables/api/permission";

const refusalOf = (error: unknown): { refusal: string } => ({
  refusal: failReason(error) ?? "The rules did not change",
});

export const $rules = defineStore(() => {
  const { book: listed, keep, read: load } = useApiBook(api.permission.rules);
  const { run: sendAdd } = useAction(api.permission.addRule);
  const { run: sendRemove } = useAction(api.permission.removeRule);
  const { run: sendCheck } = useAction(api.permission.check);

  const of = (key: string): PermissionRule[] => listed.value[key] ?? [];

  const add = async (key: string, body: RuleEdit): Promise<string | undefined> => {
    const got = await sendAdd(key, body).catch(refusalOf);
    if ("refusal" in got) return got.refusal;
    keep(key, got.rules);
    return undefined;
  };

  const remove = async (key: string, body: RuleEdit): Promise<{ at: number } | { refusal: string }> => {
    const got = await sendRemove(key, body).catch(refusalOf);
    if ("refusal" in got) return got;
    keep(key, got.rules);
    return got;
  };

  const check = (key: string, command: string): Promise<RuleCheck> =>
    sendCheck(key, command).catch((): RuleCheck => ({ answered: false }));

  return { add, check, load, of, remove };
});
