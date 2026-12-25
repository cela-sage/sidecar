import type { ChannelPost } from "../../../shared/types/channel.ts";
import { Emoji, type Verdict } from "../../../shared/utils/emoji.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { TaskHistory } from "../workstream/history.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketMentions } from "./mentions.ts";

export interface TicketReplyInput {
  channel: string;
  raise: ChannelPost;
  answer: string;
  id: string;
}

export interface TicketVerdictInput {
  channel: string;
  raise: ChannelPost;
  emoji: string;
}

interface Landing {
  channel: string;
  raise: ChannelPost;
  text: string;
  source: string;
  verdict?: Verdict;
}

// The answer has landed in the channel, so a ticket that cannot take its decision never fails the reaction or the reply.
const land = ({ channel, raise, text, source, verdict }: Landing): void => {
  if (!raise.reach.user) return;
  try {
    const asked = Plain.of(Handles.titled(raise.text));
    for (const file of TicketMentions.ticketsNamed(raise.text)) {
      const answers = TaskHistory.read(file.slug).filter((one) => one.kind === "answer");
      const last = answers.findLast(
        (one) => !!one.verdict && one.where.slug === channel && one.where.post === raise.id,
      );
      if (verdict ? last?.verdict === verdict : answers.some((one) => one.source === source)) continue;
      TaskRecord.append(file, {
        ...TaskRecord.saidBy({ who: "YOU" }),
        kind: "answer",
        where: { kind: "channel", slug: channel, post: raise.id },
        asked,
        text,
        source,
        ...filled({ verdict }),
      });
    }
  } catch (error) {
    console.error(`[answer] ${source}`, error);
  }
};

const reply = ({ channel, raise, answer, id }: TicketReplyInput): void =>
  land({ channel, raise, text: answer, source: `channel:${channel}:${id}` });

// The decision on a raise is the verdict that stands, so it lands each time it changes and a ✅ given twice adds nothing.
const verdict = ({ channel, raise, emoji }: TicketVerdictInput): void => {
  const said = Emoji.verdictOf(emoji);
  if (said)
    land({
      channel,
      raise,
      text: `${emoji} ${said}`,
      source: `channel:${channel}:${raise.id}:${emoji}`,
      verdict: said,
    });
};

export const TicketAnswers = { reply, verdict };
