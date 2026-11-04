import type { AskedQuestion } from "~/stores/questions";
import type { ConversationTurn } from "~/utils/conversation-turn";
import type { NoteHint } from "~~/shared/utils/channel-note";
import { SignedRelay } from "~~/shared/utils/signed-relay";

export type ConversationBlock =
  | { kind: "said" | "note" | "summary"; key: string; turn: ConversationTurn }
  | { kind: "you"; key: string; turn: ConversationTurn; text: string; images: string[] }
  | { kind: "channel"; key: string; by?: string; words: string; hints: NoteHint[] }
  | { kind: "pictures"; key: string; paths: string[]; pages: string[] }
  | { kind: "ran"; key: string; line?: string; printed: string[] }
  | { kind: "asking"; key: string; ask: AskedQuestion }
  | { kind: "tools"; key: string; turns: ConversationTurn[] };

export interface BlocksOf {
  key: string;
  stream: ConversationTurn[];
  isDetailed: boolean;
  open: Partial<Record<string, AskedQuestion>>;
}

const of = ({ key, stream, isDetailed, open }: BlocksOf): ConversationBlock[] => {
  const out: ConversationBlock[] = [];
  for (const [at, turn] of stream.entries()) {
    if (!isDetailed && isRun(turn)) continue;
    const id = `${turn.at}-${at}`;
    const last = out.at(-1);
    if (turn.kind === "acting") {
      const ask = turn.tool === "AskUserQuestion" && turn.ref ? open[turn.ref] : undefined;
      if (ask) out.push({ kind: "asking", key: id, ask });
      else if (last?.kind === "tools") last.turns.push(turn);
      else out.push({ kind: "tools", key: id, turns: [turn] });
    } else if (turn.kind === "command") {
      out.push({ kind: "ran", key: id, line: turn.text, printed: [] });
    } else if (turn.kind === "printed") {
      if (last?.kind === "ran") last.printed.push(turn.text);
      else out.push({ kind: "ran", key: id, printed: [turn.text] });
    } else if (turn.via === "channel") {
      const signed = SignedRelay.parse(turn.text);
      const { words, hints } = ChannelNote.parse(signed?.words ?? turn.text);
      const { text, paths, pages } = AttachedFiles.mediaOf(words);
      out.push({ kind: "channel", key: id, by: signed?.by, words: text, hints });
      if (paths.length || pages.length) out.push({ kind: "pictures", key: `${id}-pictures`, paths, pages });
    } else if (turn.role === "user") {
      const pasted = PastedImages.sourcesOf(turn.text);
      const attached = AttachedFiles.mediaOf(turn.text);
      if (pasted.length && last?.kind === "you") last.images.push(...pasted);
      if (!pasted.length && attached.text) out.push({ kind: "you", key: id, turn, text: attached.text, images: [] });
      const [paths, pages] = pasted.length ? [pasted, []] : [attached.paths, attached.pages];
      if (paths.length || pages.length) out.push({ kind: "pictures", key: `${id}-pictures`, paths, pages });
    } else if (turn.kind === "summary") out.push({ kind: "summary", key: id, turn });
    else if (turn.role === "system") out.push({ kind: "note", key: id, turn });
    else out.push({ kind: "said", key: id, turn });
  }
  const claimed = new Set(out.flatMap((block) => (block.kind === "asking" ? [block.ask.ref] : [])));
  for (const ask of Object.values(open)) {
    if (ask?.key === key && !claimed.has(ask.ref)) out.push({ kind: "asking", key: ask.ref, ask });
  }
  return out;
};

export const ConversationBlocks = { of };
