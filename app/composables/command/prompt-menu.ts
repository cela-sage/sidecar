import { clamp } from "es-toolkit";
import type { ComputedRef, Ref } from "vue";
import type { MentionSign, PickSources, PromptPick, Typed } from "~/utils/mentions";

export interface PromptMenuOptions {
  typed: () => Typed;
  sources: () => PickSources;
  edit: (change: (from: Typed) => Typed) => void;
  hasShell: () => boolean;
}

export interface PromptMenu {
  cursor: Ref<number>;
  dismiss: () => void;
  onKey: (event: KeyboardEvent) => boolean;
  pick: (row: PromptPick) => void;
  picks: ComputedRef<PromptPick[]>;
  start: (sign: MentionSign) => void;
}

const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

export const isPlainEnter = (event: KeyboardEvent): boolean =>
  event.key === "Enter" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey;

/** One list for whatever sign is being typed: an agent, a team, a ticket or a command. */
export const usePromptMenu = ({ typed, sources, edit, hasShell }: PromptMenuOptions): PromptMenu => {
  const cursor = ref(0);
  const isDismissed = ref(false);
  const isAsked = ref(false);

  const typing = computed(() =>
    isDismissed.value ? undefined : Mentions.typing(typed(), hasShell() && !isAsked.value),
  );
  const picks = computed(() => (typing.value ? Mentions.picksOf(typing.value, sources()) : []));

  const pick = (row: PromptPick): void => {
    isAsked.value = false;
    edit((from) => Mentions.put(from, row.text));
  };

  const start = (sign: MentionSign): void => {
    isAsked.value = true;
    edit((from) => Mentions.start(from, sign));
  };

  const dismiss = (): void => {
    isDismissed.value = true;
  };

  // Enter on a command already typed in full falls through, so it can be sent.
  const isWhole = (row: PromptPick): boolean => typing.value?.sign === "/" && typing.value.query === row.id;

  const onKey = (event: KeyboardEvent): boolean => {
    const step = STEPS[event.key];
    const row = picks.value[cursor.value];
    if (!row) return false;
    if (step) cursor.value = clamp(cursor.value + step, 0, picks.value.length - 1);
    else if (event.key === "Tab" || (isPlainEnter(event) && !isWhole(row))) pick(row);
    else if (event.key === "Escape") dismiss();
    else return false;
    event.preventDefault();
    return true;
  };

  watch(
    () => typed().text,
    (text) => {
      isDismissed.value = false;
      cursor.value = 0;
      if (!text.trim()) isAsked.value = false;
    },
  );

  return { cursor, dismiss, onKey, pick, picks, start };
};
