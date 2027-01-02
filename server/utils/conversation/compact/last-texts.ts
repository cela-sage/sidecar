import { SidecarConfig } from "../../../../lib/config.ts";
import { clip, lastWithin } from "../../../../shared/utils/text.ts";
import { When } from "../../../../shared/utils/when.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { conversationOf, type ConversationTurn } from "../turn/chat.ts";

const WINDOWS = [1024 * 1024, 8 * 1024 * 1024];
const MOST = 20;
const TEXT_CHARS = 1000;
const ALL_CHARS = 8000;
const HEAD_CHARS = 300;

const isTheirs = ({ kind, queued, role, text, via }: ConversationTurn): boolean =>
  role === "user" && !kind && !queued && (!via || via === "terminal") && !!text.trim();

const lineOf = ({ at, text }: ConversationTurn): string =>
  `- ${When.day(at)} ${When.clock(at)}: ${clip(text.trim(), TEXT_CHARS)}`;

// Read back from the end, since what an agent did between two texts of the user can take megabytes.
const lastIn = (key: string): string[] => {
  const ref = transcriptOf(key);
  if (!ref) return [];
  let said: ConversationTurn[] = [];
  for (const bytes of WINDOWS) {
    said = conversationOf({ key, path: ref.path, since: ref.size - bytes }).turns.filter(isTheirs);
    if (said.length >= MOST || ref.size <= bytes) break;
  }
  return said.slice(-MOST).map(lineOf);
};

const of = (key: string, chars = ALL_CHARS): string | undefined => {
  const lines = lastWithin(lastIn(key), chars - HEAD_CHARS);
  if (!lines.length) return undefined;
  const head = `What ${SidecarConfig.user()} wrote to you last, before the summary of this conversation, word for word and oldest first. You answered these already, unless the summary says one is still open.`;
  return ["<last-texts>", head, ...lines, "</last-texts>"].join("\n");
};

export const LastTexts = { of };
