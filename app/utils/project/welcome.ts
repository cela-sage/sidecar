import { andList } from "../../../shared/utils/text.ts";
import { ConversationBlocks, type ConversationBlock } from "../conversation/blocks.ts";

export interface HelloOptions {
  late: string[];
  name: string;
}

const hello = ({ late, name }: HelloOptions): ConversationBlock[] => {
  const { bareOf } = ConversationBlocks;
  const names = andList(late);
  return [
    bareOf({ id: "welcome-hello", text: `hey, i'm ${name}` }),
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

export const LeadWelcome = { hello };
