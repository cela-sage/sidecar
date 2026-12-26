import type { MentionSign } from "~/utils/mentions";

export interface ComposerInput {
  dismiss: () => void;
  focus: () => void;
  focusEnd: () => void;
  signs: MentionSign[];
  start: (sign: MentionSign) => void;
}
