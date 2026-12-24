/** One text of the talk that sets a project up. */
export interface DraftText {
  isMine: boolean;
  text: string;
}

const LIVE = "and we're live 🎉";

const isSaid = (one: DraftText | undefined, text: string): boolean => !!one && !one.isMine && one.text === text;

const answered = (talk: DraftText[], text: string): DraftText[] =>
  isSaid(talk.at(-1), text) ? talk : [...talk, { isMine: false, text }];

/** Coming back to a step shows its first lines again, and they are said again only where they answer the user. */
const opened = (talk: DraftText[], text: string): DraftText[] =>
  talk.at(-1)?.isMine || !talk.some((one) => isSaid(one, text)) ? [...talk, { isMine: false, text }] : talk;

const told = (talk: DraftText[], text: string): DraftText[] => [...talk, { isMine: true, text }];

/** A text that did not go through goes back in the prompt. */
const takenBack = (talk: DraftText[], text: string): DraftText[] => {
  const at = talk.findLastIndex((one) => one.isMine && one.text === text);
  return talk.filter((_, place) => place !== at);
};

export const DraftTalk = { LIVE, answered, opened, takenBack, told };
