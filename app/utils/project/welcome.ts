import { andList } from "../../../shared/utils/text.ts";
import { ConversationBlocks, type ConversationBlock } from "../conversation/blocks.ts";
import { DraftTalk, type DraftText } from "./talk.ts";

export interface WelcomeOptions {
  /** The leads that did not start. */
  late: string[];
  talk: DraftText[];
}

const PAST = "welcome-past";
const LIVE = "welcome-live";

const idOf = ({ text }: DraftText, at: number): string => (text === DraftTalk.LIVE ? LIVE : `${PAST}-${at}`);

/** The talk that set a project up, and what Chief of Staff texts once it is live. */
const blocksOf = ({ late, talk }: WelcomeOptions): ConversationBlock[] => {
  const { bareOf } = ConversationBlocks;
  const names = andList(late);
  const past = talk.map((one, at) => bareOf({ id: idOf(one, at), isMine: one.isMine, text: one.text }));
  return [
    ...past,
    ...(past.some(({ key }) => key === LIVE) ? [] : [bareOf({ id: LIVE, text: DraftTalk.LIVE })]),
    names
      ? bareOf({
          answers: { options: [{ label: `Start ${names}` }] },
          id: "welcome-late",
          text: `${names} didn't wake up yet`,
        })
      : bareOf({ id: "welcome-started", text: "everyone's getting started rn" }),
    bareOf({ id: "welcome-next", text: "tell me what comes first, i'll ping you when it matters" }),
  ];
};

export const ChiefWelcome = { LIVE, PAST, blocksOf };
