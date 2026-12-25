import { LoginMethod, type AccountChange } from "~~/shared/types/account";
import type { LoginChanged } from "~~/shared/types/events";
import type { CommandRan } from "~/stores/command/list";

const isMethod = (word: string): word is LoginMethod => LoginMethod.some((one) => one === word);

export const $account = defineStore(() => {
  const toasts = $toasts();
  const { run: startLogin } = useAction(api.account.login);
  const { run: endLogin } = useAction(api.account.logout);
  const { data: held, error, refresh: load } = useApi(api.account.held, { immediate: false });

  // A command typed in a conversation's composer says its failure on that composer's line, and one typed nowhere in a toast.
  const refused = ({ name, error, key }: { name: string; error: unknown; key?: string }): CommandRan => {
    const line = failLine(error, `/${name} did not run.`);
    if (key) $composer().draft.fail(key, line);
    else toasts.show(line, "destructive");
    return "failed";
  };

  const login = async (args: string, key?: string): Promise<CommandRan> => {
    if (key) $composer().draft.retry(key);
    const method = args || "claudeai";
    if (!isMethod(method)) {
      const line = "Sign in with /login, /login console or /login sso.";
      if (key) $composer().draft.fail(key, line);
      else toasts.show(line, "warning");
      return "failed";
    }
    const started = await startLogin(method).catch((error: unknown) => refused({ name: "login", error, key }));
    if (started === "failed") return "failed";
    toasts.show("Sign in on the page that opened in your browser", "neutral");
    return "shown";
  };

  const logout = async (key?: string): Promise<CommandRan> => {
    if (key) $composer().draft.retry(key);
    const done = await endLogin().catch((error: unknown) => refused({ name: "logout", error, key }));
    return done === "failed" ? "failed" : "shown";
  };

  const heard = (change: AccountChange): void => {
    if (change.kind === "failed") return toasts.show(failSentence("The sign-in failed", change.reason), "destructive");
    toasts.show(change.kind === "signed-in" ? "Signed in" : "Signed out", "success");
    if (held.value) void load();
  };

  return { error, heard, held, load, login, logout };
});

export const $logins = defineStore(() => {
  const isSigning = ref(false);
  const failure = ref<string>();
  const { refresh } = useApi(api.account.logins, { immediate: false });

  const hear = (data: LoginChanged): void => {
    if (data.keys.length) return;
    isSigning.value = false;
    failure.value = undefined;
  };

  const load = async (): Promise<void> => {
    const got = await refresh();
    if (got) hear(got);
  };

  const signIn = async (method: LoginMethod, ask: string): Promise<void> => {
    isSigning.value = true;
    failure.value = undefined;
    await $notice()
      .bell.answer(ask, { pick: method })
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

  return { account, failure, hear, isSigning, load, signIn };
});
