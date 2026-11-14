import type { AccountChange, LoginMethod } from "~~/shared/types/account";
import type { LoginChanged } from "~~/shared/types/events";

export const $logins = defineStore(() => {
  const keys = ref<string[]>([]);
  const since = ref<number>();
  const isSigning = ref(false);
  const failure = ref<string>();

  const hear = (data: LoginChanged): void => {
    keys.value = data.keys;
    since.value = data.since;
    if (data.keys.length) return;
    isSigning.value = false;
    failure.value = undefined;
  };

  const load = async (): Promise<void> => {
    const got = await $fetch<LoginChanged>("/api/logins").catch(() => undefined);
    if (got) hear(got);
  };

  const signIn = async (method: LoginMethod, ask: string): Promise<void> => {
    isSigning.value = true;
    failure.value = undefined;
    await $notices()
      .answer(ask, { pick: method })
      .catch((error: unknown) => {
        isSigning.value = false;
        failure.value = failReason(error) ?? "The sign-in did not start";
      });
  };

  const account = (change: AccountChange): void => {
    if (change.kind === "signed-out") return;
    isSigning.value = false;
    failure.value = change.kind === "failed" ? change.reason : undefined;
  };

  return { account, failure, hear, isSigning, keys, load, signIn, since };
});
