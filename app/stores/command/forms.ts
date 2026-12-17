import type { ConversationSlice } from "~~/server/utils/conversation/turn/chat";
import type { ResumableRow } from "~~/shared/types/conversation/resumable";
import type { CommandCall } from "~~/shared/utils/command";
import type { Face } from "~/composables/chrome/state";
import type { PromptRun } from "../composer/prompt";

type Form = (key: string | undefined) => Promise<PromptRun>;

export type SheetScreen = "plugin" | "mcp" | "hooks" | "workflows" | "tasks" | "feedback" | "resume";

export interface SheetAsk {
  key: string;
  screen: SheetScreen;
  text: string;
}

const THEMES = new Set(["dark", "light"]);

const exportName = (now: Date): string => `conversation-${now.toISOString().slice(0, 19).replaceAll(":", "-")}.txt`;

// Claude Code draws these only in a terminal, and Sidecar has its own form of each.
export const $commandForms = defineStore(() => {
  const sc = useSidecar();
  const chrome = useChrome();
  const stage = $face();
  const copyText = useCopy();
  const account = $account();
  const look = useTheme();
  const configAsked = ref<string>();
  const contextAsked = ref<string>();
  const pickAsked = ref<string>();
  const rulesAsked = ref<string>();
  const sheetAsked = ref<SheetAsk>();

  const show = async (key: string, face?: Face): Promise<void> => {
    if (sc.sessionKey.value !== key) await navigateTo(`/c/${key}`);
    if (face) chrome.view.set(face);
    else stage.reveal();
  };

  const opening =
    (asked: Ref<string | undefined>): Form =>
    async (key) => {
      if (!key) return "failed";
      await show(key);
      asked.value = key;
      return "shown";
    };

  const openingSheet =
    (screen: SheetScreen, text = ""): Form =>
    async (key) => {
      if (!key) return "failed";
      await show(key);
      sheetAsked.value = { key, screen, text };
      return "shown";
    };

  // The one you are in keeps running, because a pick opens the other beside it rather than switching this process.
  const openPast = async (row: ResumableRow, how: "open" | "read" | "resume"): Promise<void> => {
    await navigateTo(`/c/${row.key}`);
    stage.reveal();
    if (how === "resume") void $presence().resume(row.key);
  };

  const resumeNamed =
    (words: string): Form =>
    async (key) => {
      if (!key) return "failed";
      const found = words
        ? await $fetch<ResumableRow | undefined>(`/api/sessions/${encodeURIComponent(key)}/resumable/exact`, {
            query: { words },
          }).catch(() => undefined)
        : undefined;
      if (!found) return openingSheet("resume", words)(key);
      if (found.presence !== "here") await openPast(found, found.presence === "asleep" ? "resume" : "open");
      return "shown";
    };

  const showFace =
    (face: Face): Form =>
    async (key) => {
      if (!key) return "failed";
      await show(key, face);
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
    $prompt().fail(key, "/export did not reach the conversation. Send it again once the conversation is running.");
    return "failed";
  };

  // A send clears its draft once the command has run, so the slash that opens the menu goes in after that.
  const showHelp: Form = async (key) => {
    if (!key) return "failed";
    await show(key);
    setTimeout(() => {
      const prompt = $prompt();
      prompt.text = "/";
      prompt.focus();
    });
    return "shown";
  };

  const copyAnswer =
    (args: string): Form =>
    async (key) => {
      const back = Number(args || 1);
      if (!key || !Number.isInteger(back) || back < 1) {
        if (key) $prompt().fail(key, "Copy the last answer with /copy, or an older one with /copy 2.");
        return "failed";
      }
      const { turns } = await $fetch<ConversationSlice>(`/api/sessions/${encodeURIComponent(key)}/conversation`);
      const answer = turns.filter((one) => one.role === "assistant" && one.kind === "answer").at(-back);
      if (!answer) {
        $prompt().fail(key, "There is no answer to copy there.");
        return "shown";
      }
      await copyText(answer.text, "Copied the answer");
      return "shown";
    };

  const setTheme =
    (args: string): Form =>
    async (key) => {
      if (args && !THEMES.has(args)) {
        if (key) $prompt().fail(key, "Pick one with /theme dark or /theme light.");
        else chrome.toast("Pick one with /theme dark or /theme light.", "warning");
        return "failed";
      }
      if (args === "dark" || args === "light") look.theme.value = args;
      else look.toggle();
      chrome.toast(look.theme.value === "dark" ? "Dark theme" : "Light theme", "neutral");
      return "shown";
    };

  const of = ({ name, args }: CommandCall): Form | undefined => {
    if (name === "context") return opening(contextAsked);
    if (name === "permissions" || name === "allowed-tools") return opening(rulesAsked);
    if ((name === "config" || name === "settings") && !args) return opening(configAsked);
    if ((name === "effort" || name === "model") && !args) return opening(pickAsked);
    if ((name === "plugin" || name === "mcp") && !args) return openingSheet(name);
    if (name === "hooks" || name === "workflows") return openingSheet(name);
    if (name === "tasks" || name === "bashes") return openingSheet("tasks");
    if (name === "feedback" || name === "bug") return openingSheet("feedback", args);
    if (name === "resume" || name === "continue") return resumeNamed(args);
    if (name === "login") return (key) => account.login(args, key);
    if (name === "logout") return (key) => account.logout(key);
    if (name === "artifacts") return showFace("artifacts");
    if (name === "diff") return showFace("review");
    if (name === "help") return showHelp;
    if (name === "copy") return copyAnswer(args);
    if (name === "theme") return setTheme(args);
    return name === "export" && !args ? exportNamed : undefined;
  };

  return { configAsked, contextAsked, of, openPast, pickAsked, rulesAsked, sheetAsked };
});
