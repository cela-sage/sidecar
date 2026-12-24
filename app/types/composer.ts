import type { MentionSign } from "~/utils/mentions";

/** What a prompt asks of the input it holds. */
export interface ComposerInput {
  focus: () => void;
  focusEnd: () => void;
  signs: MentionSign[];
  start: (sign: MentionSign) => void;
}
