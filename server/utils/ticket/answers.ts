import type { ChannelPost } from "../../../shared/types/channel.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { TaskHistory } from "../tasks/history.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketMentions } from "./mentions.ts";

export interface TicketAnswerInput {
  channel: string;
  raise: ChannelPost;
  answer: string;
  id: string;
}

// The answer has landed in the channel, so a ticket that cannot take its decision never fails the reaction or the reply.
const record = ({ channel, raise, answer, id }: TicketAnswerInput): void => {
  if (!raise.reach.boss) return;
  const source = `channel:${channel}:${id}`;
  try {
    const asked = Plain.of(Handles.titled(raise.text));
    for (const file of TicketMentions.ticketsNamed(raise.text)) {
      if (TaskHistory.read(file.slug).some((one) => one.kind === "answer" && one.source === source)) continue;
      TaskRecord.append(file, {
        ...TaskRecord.saidBy({ who: "YOU" }),
        kind: "answer",
        where: { kind: "channel", slug: channel, post: raise.id },
        asked,
        text: answer,
        source,
      });
    }
  } catch (error) {
    console.error(`[answer] ${source}`, error);
  }
};

export const TicketAnswers = { record };
