import type { Agent } from "@cela/design";
import type { ComputedRef, WritableComputedRef } from "vue";
import type { AttachedDraft } from "~/composables/attachment";
import type { StackCard } from "~/utils/notice/card/kind";
import { useAttached } from "~/composables/attachment";
import { agentOf } from "~/components/channel/face.vue";

export interface AskerDraft extends Pick<AttachedDraft, "attach" | "failure" | "pieces" | "remove"> {
  canSend: ComputedRef<boolean>;
  face: ComputedRef<Agent | undefined>;
  /** What is typed is a command or the start of one, which an asker never takes. */
  isCommand: ComputedRef<boolean>;
  placeholder: ComputedRef<string>;
  send: () => void;
  text: WritableComputedRef<string>;
}

/** The words typed under a question, which answer whoever asked it. */
export const useAskerDraft = (cardOf: () => StackCard | undefined): AskerDraft => {
  const { waiting } = $notice();
  const { attach, clear, failure, files, isPending, pieces, remove } = useAttached();
  const card = computed(cardOf);

  const text = computed({
    get: () => (card.value && waiting.drafts[card.value.id]) ?? "",
    set: (now) => {
      if (card.value) waiting.drafts[card.value.id] = now;
    },
  });
  const isCommand = computed(() => !!card.value && SlashCommand.isCall(text.value));
  const face = computed(() => card.value?.speaker && agentOf(card.value.speaker));
  const placeholder = computed(() => {
    if (!card.value) return "";
    const { kind, name } = card.value;
    if (kind === "setup") return "Run which claude in a terminal and paste what it says";
    if (kind === "signOff") return `Or tell ${name} what to change`;
    return waiting.pressesOf(card.value).length ? `Or tell ${name} something else` : `Reply to ${name}`;
  });
  const canSend = computed(() => (!!text.value.trim() || !!files.value.length) && !isPending.value);

  const send = (): void => {
    if (!card.value || !canSend.value) return;
    const said = AttachedFiles.append(
      text.value,
      files.value.map((one) => one.path),
    );
    text.value = "";
    clear();
    waiting.say(card.value, said);
  };

  watch(() => card.value?.id, clear);

  return { attach, canSend, face, failure, isCommand, pieces, placeholder, remove, send, text };
};
