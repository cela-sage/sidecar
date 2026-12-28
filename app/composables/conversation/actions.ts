import type { ConversationTarget } from "~/stores/conversation/menu";
import { Seated } from "~~/shared/utils/seated";

export type ConversationActionId =
  "fresh" | "mention" | "read" | "remove" | "rename" | "restart" | "resume" | "reveal" | "sleep" | "terminal";

export interface ConversationAction {
  id: ConversationActionId;
  label: string;
  detail?: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => unknown;
}

interface Actions {
  groups: ComputedRef<ConversationAction[][]>;
  called: ComputedRef<string>;
  rename: (title: string) => void;
}

export const useConversationActions = (target: () => ConversationTarget | undefined, renaming: () => void): Actions => {
  const sidecar = $sidecar();
  const chief = $chief();
  const claude = $claude();
  const desk = $desk();
  const dock = $dock();
  const reset = $contextReset();
  const { draft } = $composer();
  const { menu, presence, seen } = $conversation();
  const toasts = $toasts();

  const calledOf = ({ key, title }: ConversationTarget): string => {
    const session = sidecar.sessionOf(key);
    return session ? Seated.nameOf(session) : title || key;
  };
  const called = computed(() => {
    const one = target();
    return one ? calledOf(one) : "";
  });

  const toasted = async (run: Promise<string | undefined>, next?: string): Promise<void> => {
    const failure = await run;
    if (failure) toasts.show(next ? withNextStep(failure, next) : failure, "destructive");
  };

  const openTerminal = ({ key, name }: { key: string; name: string }): Promise<string | undefined> =>
    failureOf(
      () => dock.attach(key),
      (error) => failLine(error, `${name} didn't open in Terminal.`),
    );

  const groups = computed((): ConversationAction[][] => {
    const one = target();
    if (!one) return [];
    const isAway = isOffline(sidecar.sessions, one.key);
    const isClearing = reset.clearing.includes(one.key);
    const isRestarting = claude.isRestarting(one.key);
    const hasTerminal = !isAway && !chief.isIts(one.key);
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
        ...(seen.keys[one.key] ? [{ id: "read" as const, label: "Mark as read", run: () => seen.see(one.key) }] : []),
        {
          id: "mention",
          label: "Mention",
          run: () => draft.mention({ key: one.key, title: calledOf(one) }),
        },
        ...(hasTerminal
          ? [
              {
                id: "terminal" as const,
                label: "Open in Terminal",
                disabled: isRestarting,
                run: () => toasted(openTerminal(named)),
              },
            ]
          : []),
        ...(one.isInTree
          ? []
          : [{ id: "reveal" as const, label: "Show in the sidebar", run: () => menu.reveal(one.key) }]),
      ],
      [
        { id: "rename", label: "Rename", run: renaming },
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
