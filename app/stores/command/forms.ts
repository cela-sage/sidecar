import type { ResumableRow } from "~~/shared/types/conversation/resumable";
import type { CommandCall } from "~~/shared/utils/command";
import type { Face } from "~/stores/face";
import type { CommandRan } from "~/stores/command/list";

type Form = (key: string | undefined) => Promise<CommandRan>;

/** What opens inside the prompt that talks to a conversation. */
export type PromptPanel = "context" | "mode" | "model" | "plus" | "review" | "status" | "usage";

export interface PanelAsk {
  key: string;
  panel: PromptPanel;
}

export type SheetScreen = "plugin" | "mcp" | "hooks" | "workflows" | "tasks" | "feedback" | "resume";

export interface SheetAsk {
  key: string;
  screen: SheetScreen;
  text: string;
}

const THEMES = new Set(["dark", "light"]);

const exportName = (now: Date): string => `conversation-${now.toISOString().slice(0, 19).replaceAll(":", "-")}.txt`;

// Claude Code draws these only in a terminal, and Sidecar has its own form of each.
export const $forms = defineStore(() => {
  const sidecar = $sidecar();
  const toasts = $toasts();
  const stage = $face();
  const copyText = useCopy();
  const account = $account();
  const look = useTheme();
  const configAsked = ref<string>();
  const panelAsked = ref<PanelAsk>();
  const rulesAsked = ref<string>();
  const sheetAsked = ref<SheetAsk>();
  const { run: findNamed } = useAction(api.conversation.resumableNamed);
  const { run: readTurns } = useAction(api.conversation.read);
  const { run: sendCommand } = useAction(api.command.run);

  const show = async (key: string, face?: Face): Promise<void> => {
    if (sidecar.sessionKey !== key) await navigateTo(`/c/${key}`);
    if (face) stage.set(face);
    else stage.reveal();
  };

  const askConfig: Form = async (key) => {
    if (!key) return "failed";
    await show(key);
    configAsked.value = key;
    return "shown";
  };

  // What the prompt itself opens stays where it was asked, so ⌘K leaves the chat behind it in place.
  const opening =
    (ask: (key: string) => void): Form =>
    async (key) => {
      if (!key) return "failed";
      if ($composer().draft.key !== key) await show(key);
      ask(key);
      return "shown";
    };
  const askRules = opening((key) => (rulesAsked.value = key));
  const openingPanel = (panel: PromptPanel): Form => opening((key) => (panelAsked.value = { key, panel }));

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
    if (how === "resume") void $conversation().presence.resume(row.key);
  };

  const resumeNamed =
    (words: string): Form =>
    async (key) => {
      if (!key) return "failed";
      const found = words ? await findNamed(key, words).catch(() => undefined) : undefined;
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
    const command = { name: "export", args: exportName(new Date()) };
    const sent = await sendCommand(key, command).catch(() => undefined);
    if (sent) return "shown";
    $composer().draft.fail(
      key,
      "/export did not reach the conversation. Send it again once the conversation is running.",
    );
    return "failed";
  };

  // A send clears its draft once the command has run, so the slash that opens the menu goes in after that.
  const showHelp: Form = async (key) => {
    if (!key) return "failed";
    await show(key);
    setTimeout(() => {
      const { draft } = $composer();
      draft.text = "/";
      draft.focus();
    });
    return "shown";
  };

  const copyAnswer =
    (args: string): Form =>
    async (key) => {
      const back = Number(args || 1);
      if (!key || !Number.isInteger(back) || back < 1) {
        if (key) $composer().draft.fail(key, "Copy the last answer with /copy, or an older one with /copy 2.");
        return "failed";
      }
      const { turns } = await readTurns(key);
      const answer = turns.filter((one) => one.text && (one.kind === "answer" || one.kind === "message")).at(-back);
      if (!answer) {
        $composer().draft.fail(key, "There is no answer to copy there.");
        return "shown";
      }
      await copyText(answer.text, "Copied the answer");
      return "shown";
    };

  const setTheme =
    (args: string): Form =>
    async (key) => {
      if (args && !THEMES.has(args)) {
        if (key) $composer().draft.fail(key, "Pick one with /theme dark or /theme light.");
        else toasts.show("Pick one with /theme dark or /theme light.", "warning");
        return "failed";
      }
      if (args === "dark" || args === "light") look.theme.value = args;
      else look.toggle();
      return "shown";
    };

  const of = ({ name, args }: CommandCall): Form | undefined => {
    if (name === "context" || name === "status") return openingPanel(name);
    if (name === "usage" || name === "cost" || name === "stats") return openingPanel("usage");
    if (name === "permissions" || name === "allowed-tools") return askRules;
    if ((name === "config" || name === "settings") && !args) return askConfig;
    if ((name === "effort" || name === "model") && !args) return openingPanel("model");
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

  return { configAsked, of, openPast, panelAsked, rulesAsked, sheetAsked };
});
