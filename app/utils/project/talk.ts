import type { FlowStep } from "./draft";

export interface DraftText {
  isMine: boolean;
  text: string;
  isOn?: boolean;
  step?: FlowStep;
}

const isSame = (one: DraftText | undefined, other: DraftText): boolean =>
  one?.isMine === other.isMine && one.text === other.text;

const said = (talk: DraftText[], one: DraftText): DraftText[] =>
  !one.isMine && isSame(talk.at(-1), one) ? talk : [...talk, one];

const once = (talk: DraftText[], one: DraftText): DraftText[] =>
  talk.some((other) => isSame(other, one)) ? talk : [...talk, one];

const BEFORE_READING = new Set<FlowStep | undefined>(["folders", "setup"]);

const restarted = (talk: DraftText[]): DraftText[] => {
  const kept = talk.filter(({ step }) => BEFORE_READING.has(step));
  return [...kept.filter(({ isOn }) => !isOn), ...kept.filter(({ isOn }) => isOn).slice(-1)];
};

const takenBack = (talk: DraftText[], text: string): DraftText[] => {
  const at = talk.findLastIndex((one) => one.isMine && one.text === text);
  return talk.filter((_, place) => place !== at);
};

export const DraftTalk = { once, restarted, said, takenBack };
