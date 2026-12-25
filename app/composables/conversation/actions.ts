import type { ConversationTarget } from "~/stores/conversation/menu";
import { Seated } from "~~/shared/utils/seated";

export type ConversationActionId =
  "fresh" | "mention" | "remove" | "rename" | "restart" | "resume" | "reveal" | "sleep";

export interface ConversationAction {
  id: ConversationActionId;
  label: string;
  /** What it does to the agent, where its name alone does not say. */
  detail?: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => unknown;
}

interface Actions {
  groups: ComputedRef<ConversationAction[][]>;
  /** What Rename starts from: an agent's own name, or a plain conversation's title. */
  called: ComputedRef<string>;
  rename: (title: string) => void;
}

export const useConversationActions = (target: () => ConversationTarget | undefined, renaming: () => void): Actions => {
  const sidecar = $sidecar();
  const claude = $claude();
  const desk = $desk();
  const reset = $contextReset();
  const { draft } = $composer();
  const { menu, presence } = $conversation();
  const toasts = $toasts();

  const calledOf = ({ key, title }: ConversationTarget): string => {
    const session = sidecar.sessionOf(key);
    return session ? Seated.nameOf(session) : title || key;
  };
  const called = computed(() => {
    const one = target();
    return one ? calledOf(one) : "";
  });

  // The menu has closed by the time an action fails, so its failure is a toast that says where to try again.
  const toasted = async (run: Promise<string | undefined>, next?: string): Promise<void> => {
    const failure = await run;
    if (failure) toasts.show(next ? withNextStep(failure, next) : failure, "destructive");
  };

  const groups = computed((): ConversationAction[][] => {
    const one = target();
    if (!one) return [];
    const isAway = isOffline(sidecar.sessions, one.key);
    const isClearing = reset.clearing.includes(one.key);
    const isChief = sidecar.sessionOf(one.key)?.seat?.role === "EA";
    const isRestarting = claude.isRestarting(one.key);
    const named = { key: one.key, name: calledOf(one) };
    const live: ConversationAction[] = [
      {
        id: "fresh",
        label: isClearing ? "Starting fresh" : "Start fresh",
        detail: `${named.name} forgets this chat`,
        disabled: isClearing,
        run: () => toasted(reset.clearConversation(named), "Start fresh again from its menu."),
      },
      {
        id: "restart",
        label: isRestarting ? "Restarting" : "Restart",
        detail: "Keeps the chat",
        disabled: isClearing || isRestarting,
        run: () => toasted(claude.restart(one.key)),
      },
      {
        id: "sleep",
        label: "Put to sleep",
        run: () => toasted(presence.takeOffline(one.key), "Put it to sleep again from its menu."),
      },
    ];
    return [
      [
        {
          id: "mention",
          label: "Mention",
          run: () => draft.mention({ key: one.key, title: calledOf(one) }),
        },
        ...(one.isInTree
          ? []
          : [{ id: "reveal" as const, label: "Show in the sidebar", run: () => menu.reveal(one.key) }]),
      ],
      [
        ...(isChief ? [] : [{ id: "rename" as const, label: "Rename", run: renaming }]),
        ...(isAway ? [{ id: "resume" as const, label: "Wake up", run: () => presence.resume(one.key) }] : live),
      ],
      [
        {
          id: "remove",
          label: "Let go",
          danger: true,
          run: () => desk.removeConversation(named),
        },
      ],
    ];
  });

  const rename = (title: string): void => {
    const one = target();
    if (!one || title === called.value) return;
    const change = { key: one.key, title, name: calledOf(one) };
    void (sidecar.sessionOf(one.key)?.agent ? desk.renameAgent(change) : desk.renameConversation(change));
  };

  return { called, groups, rename };
};
