import { LoginMethod, type AccountChange } from "~~/shared/types/account";
import type { PromptRun } from "./prompt";

const isMethod = (word: string): word is LoginMethod => LoginMethod.some((one) => one === word);

export const $account = defineStore(() => {
  const chrome = useChrome();

  const refused = (name: string, error: unknown): PromptRun => {
    chrome.toast(failReason(error) ?? `/${name} did not run`, "destructive");
    return "failed";
  };

  const login = async (args: string): Promise<PromptRun> => {
    const method = args || "claudeai";
    if (!isMethod(method)) {
      chrome.toast("Sign in with /login, /login console or /login sso", "warning");
      return "failed";
    }
    const started = await $fetch("/api/account/login", { body: { method }, method: "POST" }).catch((error: unknown) =>
      refused("login", error),
    );
    if (started === "failed") return "failed";
    chrome.toast("Sign in on the page that opened in your browser", "neutral");
    return "shown";
  };

  const logout = async (): Promise<PromptRun> => {
    const done = await $fetch("/api/account/logout", { method: "POST" }).catch((error: unknown) =>
      refused("logout", error),
    );
    return done === "failed" ? "failed" : "shown";
  };

  const heard = (change: AccountChange): void => {
    if (change.kind === "failed") return chrome.toast(`The sign-in failed: ${change.reason}`, "destructive");
    chrome.toast(change.kind === "signed-in" ? "Signed in" : "Signed out", "success");
  };

  return { heard, login, logout };
});
