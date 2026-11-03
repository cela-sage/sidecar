import type { CommandCall } from "~~/shared/utils/slash-command";
import type { PromptRun } from "./prompt";

type Form = (key: string | undefined) => Promise<PromptRun>;

const exportName = (now: Date): string => `conversation-${now.toISOString().slice(0, 19).replaceAll(":", "-")}.txt`;

// Claude Code draws these only in a terminal, and the sidecar has its own form of each.
export const $commandForms = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const account = $account();
  const contextAsked = ref<string>();

  const showContext: Form = async (key) => {
    if (!key) return "failed";
    if (sc.sessionKey.value !== key) await navigateTo(`/c/${key}`);
    chrome.view.set("conversation");
    contextAsked.value = key;
    return "shown";
  };

  // A bare /export asks on a screen where to put the file, and a named one writes it and prints where it went.
  const exportNamed: Form = async (key) => {
    if (!key) return "failed";
    const body = { name: "export", args: exportName(new Date()) };
    const sent = await $fetch(`/api/sessions/${encodeURIComponent(key)}/command`, { body, method: "POST" }).catch(
      () => undefined,
    );
    if (sent) return "shown";
    chrome.toast("/export did not reach the conversation", "destructive");
    return "failed";
  };

  const of = ({ name, args }: CommandCall): Form | undefined => {
    if (name === "context") return showContext;
    if (name === "login") return () => account.login(args);
    if (name === "logout") return () => account.logout();
    return name === "export" && !args ? exportNamed : undefined;
  };

  return { contextAsked, of };
});
