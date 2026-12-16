import type { ConversationTarget } from "~/stores/conversation-menu";

export type ConversationActionId =
  "clear" | "copy" | "mention" | "offline" | "open" | "remove" | "rename" | "respawn" | "resume" | "reveal";

export interface ConversationAction {
  id: ConversationActionId;
  label: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => unknown;
}

interface Actions {
  groups: ComputedRef<ConversationAction[][]>;
  nameOf: (one: ConversationTarget) => string;
  rename: (title: string) => void;
}

export const useConversationActions = (target: () => ConversationTarget | undefined, renaming: () => void): Actions => {
  const sc = useSidecar();
  const copy = useCopy();
  const desk = $desk();
  const reset = $conversationReset();
  const prompt = $prompt();
  const presence = $presence();
  const chrome = useChrome();
  const conversationMenu = $conversationMenu();

  const nameOf = (one: ConversationTarget): string => one.title || one.key;
  const calledOf = (one: ConversationTarget): string =>
    sc.sessions.value.find((session) => session.key === one.key)?.agent?.name ?? nameOf(one);

  const open = (one: ConversationTarget): void => {
    if (one.open) return one.open();
    sc.sessionKey.value = one.key;
    void navigateTo(`/c/${one.key}`, { replace: true });
  };

  // The menu has closed by the time an action fails, so its failure is a toast that says where to try again.
  const toasted = async (run: Promise<string | undefined>, next: string): Promise<void> => {
    const failure = await run;
    if (failure) chrome.toast(withNextStep(failure, next), "destructive");
  };

  const groups = computed((): ConversationAction[][] => {
    const one = target();
    if (!one) return [];
    const isAway = isOffline(sc.sessions.value, one.key);
    const isClearing = reset.clearing.includes(one.key);
    const named = { key: one.key, name: calledOf(one) };
    const live: ConversationAction[] = [
      {
        id: "clear",
        label: isClearing ? "Clearing context" : "Clear context",
        disabled: isClearing,
        run: () => toasted(reset.clearConversation(named), "Clear it again from its menu."),
      },
      {
        id: "respawn",
        label: "Respawn",
        disabled: isClearing,
        run: () => toasted(reset.respawnConversation(named), "Respawn it again from its menu."),
      },
      {
        id: "offline",
        label: "Take offline",
        run: async () => {
          const failure = await presence.takeOffline(one.key);
          if (failure) chrome.toast(withNextStep(failure, "Take it offline again from its menu."), "destructive");
        },
      },
    ];
    return [
      [
        { id: "open", label: "Open", run: () => open(one) },
        {
          id: "mention",
          label: "Mention in the prompt",
          run: () => prompt.mention({ key: one.key, title: nameOf(one) }),
        },
        ...(one.isInTree
          ? []
          : [{ id: "reveal" as const, label: "Reveal in the tree", run: () => conversationMenu.reveal(one.key) }]),
        { id: "copy", label: "Copy id", run: () => copy(one.key, `Copied ${one.key}`) },
      ],
      [
        { id: "rename", label: "Rename", run: renaming },
        ...(isAway ? [{ id: "resume" as const, label: "Resume", run: () => presence.resume(one.key) }] : live),
        {
          id: "remove",
          label: "Remove",
          danger: true,
          run: () => desk.removeConversation({ key: one.key, name: nameOf(one) }),
        },
      ],
    ];
  });

  const rename = (title: string): void => {
    const one = target();
    if (one && title !== one.title) void desk.renameConversation({ key: one.key, title, name: nameOf(one) });
  };

  return { groups, nameOf, rename };
};
