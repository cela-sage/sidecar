import { clamp } from "es-toolkit";
import type { ComputedRef, Ref } from "vue";
import type { MentionSign, PickSources, PromptPick, Typed } from "~/utils/mentions";

export interface PromptMenuOptions {
  typed: () => Typed;
  sources: () => PickSources;
  edit: (change: (from: Typed) => Typed) => void;
  hasShell: () => boolean;
  /** Sends the text as it stands, where a command can run as soon as it is picked. */
  send?: () => void;
}

export interface PromptMenu {
  cursor: Ref<number>;
  dismiss: () => void;
  onKey: (event: KeyboardEvent) => boolean;
  /** Takes a row as Enter does. */
  pick: (row: PromptPick) => void;
  picks: ComputedRef<PromptPick[]>;
  start: (sign: MentionSign) => void;
}

const STEPS: Partial<Record<string, number>> = { ArrowDown: 1, ArrowUp: -1 };

export const isPlainEnter = (event: KeyboardEvent): boolean =>
  event.key === "Enter" && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey;

/** One list for whatever sign is being typed: an agent, a team, a ticket or a command. */
export const usePromptMenu = ({ typed, sources, edit, hasShell, send }: PromptMenuOptions): PromptMenu => {
  const cursor = ref(0);
  const isDismissed = ref(false);
  const isAsked = ref(false);

  const typing = computed(() =>
    isDismissed.value ? undefined : Mentions.typing(typed(), hasShell() && !isAsked.value),
  );
  const picks = computed(() => (typing.value ? Mentions.picksOf(typing.value, sources()) : []));

  const fill = (row: PromptPick): void => {
    isAsked.value = false;
    edit((from) => Mentions.put(from, row.text));
  };

  const pick = (row: PromptPick): void => {
    if (!send || !row.isWhole) return fill(row);
    edit(() => ({ caret: row.text.length, text: row.text }));
    send();
  };

  const start = (sign: MentionSign): void => {
    isAsked.value = true;
    edit((from) => Mentions.start(from, sign));
  };

  const dismiss = (): void => {
    isDismissed.value = true;
  };

  // Enter on a command already typed in full falls through, so it can be sent.
  const isTyped = (row: PromptPick): boolean => typing.value?.sign === "/" && typing.value.query === row.id;

  const onKey = (event: KeyboardEvent): boolean => {
    const step = STEPS[event.key];
    const row = picks.value[cursor.value];
    if (!row) return false;
    if (step) cursor.value = clamp(cursor.value + step, 0, picks.value.length - 1);
    else if (event.key === "Tab") fill(row);
    else if (isPlainEnter(event) && !isTyped(row)) pick(row);
    else if (event.key === "Escape") {
      event.stopPropagation();
      dismiss();
    } else return false;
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
