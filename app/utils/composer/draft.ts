import type { ElementPick, PickAnchor } from "~~/shared/types/pick";
import { AttachedFiles } from "../../../shared/utils/attachment/index.ts";
import { PickBlock, type PickThreadRef } from "../../../shared/utils/pick-block.ts";
import { QuoteNotes, type QuoteNote } from "../../../shared/utils/quote/index.ts";
import type { Attachment } from "../attachments.ts";
import { ShellBlock } from "../shell/index.ts";

/** Where a note sits on its surface, which the gutters and the lines of a diff or file draw while it waits. */
export interface PromptNote {
  anchor?: PickAnchor;
  block?: string;
  canEdit?: boolean;
  file?: string;
  mark?: string;
  path?: string;
  quote?: string;
  source?: string;
  top?: number;
}

/** A note on a passage of a message, the user's or an agent's, which goes as the passage quoted with the note under it. */
export interface PromptRemark {
  message: string;
  note: string;
  quote: string;
  source: string;
}

export interface PromptBlock {
  id: string;
  /** Quotes the one message this draft answers, with the draft's own words as the answer. */
  isReply?: true;
  label: string;
  note?: PromptNote;
  pick?: ElementPick;
  remark?: PromptRemark;
  text: string;
  thread?: PickThreadRef;
}

export interface Draft {
  text: string;
  files: Attachment[];
  blocks: PromptBlock[];
}

export interface DraftWordsOptions {
  /** Reactions the agent has not read yet, which go ahead of the notes. */
  reactions?: QuoteNote[];
  threads?: Map<string, PickThreadRef>;
}

// A send can take seconds, so what was typed or attached while it was on its way stays and only what went is gone.
const leftAfter = (now: Draft, went: Draft): Draft => ({
  text: now.text.startsWith(went.text) ? now.text.slice(went.text.length).trimStart() : now.text,
  files: now.files.filter((one) => !went.files.includes(one)),
  blocks: now.blocks.filter((one) => !went.blocks.includes(one)),
});

const quoteOf = (one: PromptBlock, thread?: PickThreadRef): string =>
  [
    `${one.label}:\n\n\`\`\`\n${one.text}\n\`\`\``,
    ...(thread ? [`Saved as note ${thread.n} on ${thread.slug}`] : []),
  ].join("\n");

// An emoji reads as a reaction only alone under its quote, so with one what else goes stands after the rule.
const wordsOf = (
  { text, files, blocks }: Draft,
  { reactions = [], threads = new Map() }: DraftWordsOptions = {},
): string => {
  const picks = blocks.flatMap((one) => (one.pick ? [one.pick] : []));
  const notes = [...reactions, ...blocks.flatMap((one) => (one.remark ? [one.remark] : []))];
  const extras = blocks.filter((one) => !one.pick && !one.remark).map((one) => quoteOf(one, threads.get(one.id)));
  const said = reactions.length
    ? [QuoteNotes.textOf(notes, [text.trim(), ...extras].filter(Boolean).join("\n\n"))]
    : [QuoteNotes.textOf(notes, text.trim()), ...extras];
  return AttachedFiles.append([PickBlock.of(picks, threads), ...said].filter(Boolean).join("\n\n"), [
    ...files.map((one) => one.path),
    ...picks.flatMap((one) => one.picture ?? []),
  ]);
};

const anchorsOf = (blocks: PromptBlock[]): Map<string, PickAnchor> =>
  new Map(
    blocks.flatMap((one) => {
      const anchor = one.pick?.anchor ?? one.note?.anchor;
      return anchor && !one.thread ? [[one.id, anchor] as const] : [];
    }),
  );

const bangOf = ({ text, files, blocks }: Draft): string | undefined =>
  files.length || blocks.length ? undefined : ShellBlock.bangOf(text);

// A quote on its own says nothing, so a reply waits for its words.
const isEmpty = ({ text, files, blocks }: Draft): boolean =>
  !text.trim() && !files.length && blocks.every((one) => one.isReply);

export const PromptDrafts = { anchorsOf, bangOf, isEmpty, leftAfter, wordsOf };
