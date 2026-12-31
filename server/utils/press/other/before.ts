import type { PressSpot } from "../../../../shared/types/press.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { Plain } from "../../../../shared/utils/plain.ts";
import { clip } from "../../../../shared/utils/text.ts";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Latest } from "../../conversation/list/latest.ts";
import { transcriptOf } from "../../conversation/list/transcripts.ts";
import { conversationOf } from "../../conversation/turn/chat.ts";
import { Replies } from "../source.ts";

const BACK_BYTES = 1024 * 1024;
const SAYINGS = 12;
const SAID_CHARS = 600;

/** What was said before a question, up to the user's last words, since what its asker wrote after those leans to one answer. */
const of = ({ conversation, turn }: PressSpot, asker: string): string[] => {
  const path = transcriptOf(conversation)?.path;
  const at = path && Replies.rowOf(path, turn)?.at;
  if (!at) return [];
  const said = conversationOf({ key: conversation, path, since: at - BACK_BYTES, until: at }).turns.filter(
    (one) => Latest.isMessage(one) && one.text.trim() !== MessageTool.DONE,
  );
  return said
    .slice(0, said.findLastIndex(({ role }) => role === "user") + 1)
    .slice(-SAYINGS)
    .map(({ role, text }) => `${role === "user" ? SidecarConfig.user() : asker}: ${clip(Plain.of(text), SAID_CHARS)}`);
};

export const OthersBefore = { of };
