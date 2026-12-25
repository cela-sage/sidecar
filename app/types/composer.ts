import type { MentionSign } from "~/utils/mentions";

/** What a prompt asks of the input it holds. */
export interface ComposerInput {
  /** Closes the list for what is being typed, until more is typed. */
  dismiss: () => void;
  focus: () => void;
  focusEnd: () => void;
  signs: MentionSign[];
  start: (sign: MentionSign) => void;
}
