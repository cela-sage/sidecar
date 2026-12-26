import { andList } from "../../../shared/utils/text.ts";
import { ConversationBlocks, type ConversationBlock } from "../conversation/blocks.ts";
import { DraftTalk, type DraftText } from "./talk.ts";

export interface HelloOptions {
  /** The leads that did not start. */
  late: string[];
  /** Who leads the project. */
  name: string;
}

const PAST = "welcome-past";
const LIVE = "welcome-live";

const idOf = ({ text }: DraftText, at: number): string => (text === DraftTalk.LIVE ? LIVE : `${PAST}-${at}`);

/** The talk with Chief of Staff that set the project up. */
const setUp = (talk: DraftText[]): ConversationBlock[] => {
  const { bareOf } = ConversationBlocks;
  const past = talk.map((one, at) => bareOf({ id: idOf(one, at), isMine: one.isMine, text: one.text }));
  return past.some(({ key }) => key === LIVE) ? past : [...past, bareOf({ id: LIVE, text: DraftTalk.LIVE })];
};

/** What the Project Lead texts first, once the project is live. */
const hello = ({ late, name }: HelloOptions): ConversationBlock[] => {
  const { bareOf } = ConversationBlocks;
  const names = andList(late);
  return [
    bareOf({ id: "welcome-hello", text: `hey, i'm ${name}, i lead this project from here` }),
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

export const LeadWelcome = { LIVE, PAST, hello, setUp };
