import { LoginMethod, type AccountChange } from "~~/shared/types/account";
import type { PromptRun } from "./prompt";

const isMethod = (word: string): word is LoginMethod => LoginMethod.some((one) => one === word);

export const $account = defineStore(() => {
  const chrome = useChrome();

  // A command typed in a conversation's composer says its failure on that composer's line, and one typed nowhere in a toast.
  const refused = ({ name, error, key }: { name: string; error: unknown; key?: string }): PromptRun => {
    const line = failLine(error, `/${name} did not run.`);
    if (key) $prompt().fail(key, line);
    else chrome.toast(line, "destructive");
    return "failed";
  };

  const login = async (args: string, key?: string): Promise<PromptRun> => {
    if (key) $prompt().retry(key);
    const method = args || "claudeai";
    if (!isMethod(method)) {
      const line = "Sign in with /login, /login console or /login sso.";
      if (key) $prompt().fail(key, line);
      else chrome.toast(line, "warning");
      return "failed";
    }
    const started = await $fetch("/api/account/login", { body: { method }, method: "POST" }).catch((error: unknown) =>
      refused({ name: "login", error, key }),
    );
    if (started === "failed") return "failed";
    chrome.toast("Sign in on the page that opened in your browser", "neutral");
    return "shown";
  };

  const logout = async (key?: string): Promise<PromptRun> => {
    if (key) $prompt().retry(key);
    const done = await $fetch("/api/account/logout", { method: "POST" }).catch((error: unknown) =>
      refused({ name: "logout", error, key }),
    );
    return done === "failed" ? "failed" : "shown";
  };

  const heard = (change: AccountChange): void => {
    if (change.kind === "failed") return chrome.toast(failSentence("The sign-in failed", change.reason), "destructive");
    chrome.toast(change.kind === "signed-in" ? "Signed in" : "Signed out", "success");
  };

  return { heard, login, logout };
});
