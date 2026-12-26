import { ConversationBlocks } from "../conversation/blocks.ts";
import type { SaidElsewhere } from "../conversation/at.ts";
import type { FlowStep } from "./draft";

/** One text of the talk that sets a project up. */
export interface DraftText {
  isMine: boolean;
  text: string;
  /** It only went on to the next step. */
  isOn?: boolean;
  /** Where it was said. */
  step?: FlowStep;
}

/** The talk that set a project up, once it is over. */
export interface SetUpTalk {
  /** When the project went live. */
  at: number;
  talk: DraftText[];
}

const isSame = (one: DraftText | undefined, other: DraftText): boolean =>
  one?.isMine === other.isMine && one.text === other.text;

/** Chief of Staff says a thing once in a row, however often it is what comes out. */
const said = (talk: DraftText[], one: DraftText): DraftText[] =>
  !one.isMine && isSame(talk.at(-1), one) ? talk : [...talk, one];

/** Going back and on again shows the same lines and presses the same replies, which were said the first time. */
const once = (talk: DraftText[], one: DraftText): DraftText[] =>
  talk.some((other) => isSame(other, one)) ? talk : [...talk, one];

const BEFORE_READING = new Set<FlowStep | undefined>(["folders", "setup"]);

/** Other folders are another start, so only what was said before they were read is still true. */
const restarted = (talk: DraftText[]): DraftText[] => {
  const kept = talk.filter(({ step }) => BEFORE_READING.has(step));
  return [...kept.filter(({ isOn }) => !isOn), ...kept.filter(({ isOn }) => isOn).slice(-1)];
};

/** A text that did not go through goes back in the prompt. */
const takenBack = (talk: DraftText[], text: string): DraftText[] => {
  const at = talk.findLastIndex((one) => one.isMine && one.text === text);
  return talk.filter((_, place) => place !== at);
};

/** The talk as Chief of Staff's own chat shows it. */
const blocksOf = ({ at, talk }: SetUpTalk): SaidElsewhere => ({
  at,
  said: talk.map(({ isMine, text }, place) =>
    ConversationBlocks.bareOf({ at, id: `set-up-${at}-${place}`, isMine, text }),
  ),
});

export const DraftTalk = { blocksOf, once, restarted, said, takenBack };
