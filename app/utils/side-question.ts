import type { Node } from "comark";
import { ProseWords } from "./markdown/ref/words.ts";
import type { AskClaudeExchange } from "~~/shared/types/ask-claude";
import { ConversationBlocks, type ConversationBlock } from "./conversation/blocks.ts";
import type { LineSpan } from "./editor/code/notes";

export interface AskClaudeTurn {
  id: string;
  question: string;
  answer?: string;
  failure?: string;
  isSent?: boolean;
  prompt?: string;
}

// The same window /btw replays, so a follow-up can lean on what was asked before.
const HISTORY_MAX = 20;

export const askClaudeHistory = (turns: AskClaudeTurn[]): AskClaudeExchange[] => {
  return turns
    .flatMap((turn) => (turn.answer ? [{ question: turn.prompt ?? turn.question, response: turn.answer }] : []))
    .slice(-HISTORY_MAX);
};

export type SideSurface = "artifact" | "files" | "review";

export interface SideAnchor {
  surface: SideSurface;
  place: string;
  label: string;
  where: string;
  quote: string;
  lines?: LineSpan;
  mark?: string;
  path?: string;
  block?: string;
  top?: number;
}

export type SideStatus = "open" | "resolved" | "sent";

export interface SideThread {
  id: string;
  key: string;
  anchor: SideAnchor;
  turns: AskClaudeTurn[];
  status: SideStatus;
  draft: string;
}

export type SideQuestionState =
  "empty" | "asking" | "answered" | "followup" | "thread" | "failed" | "resolved" | "sent";

interface LineRef {
  lines: LineSpan;
  text: string;
}

// The session can read the file itself, so a handover quotes only enough to find the spot, as the tray does.
const QUOTE_MAX = 160;
const LINE_REF = /\blines?\s+(\d+)(?:\s*(?:-|–|to)\s*(\d+))?/gi;
const ELSEWHERE = /^\s*(?:of|in)\s+[`"']?((?:~?\/)?[\w@.-]+(?:\/[\w@.-]+)*\.[A-Za-z0-9]+)/;
const VERBATIM = new Set(["code", "pre"]);

const stateOf = ({ status, turns }: SideThread): SideQuestionState => {
  if (status !== "open") return status;
  const last = turns.at(-1);
  if (!last) return "empty";
  if (last.failure) return "failed";
  if (!last.answer) return turns.length > 1 ? "followup" : "asking";
  return turns.length > 1 ? "thread" : "answered";
};

/** A question and what came back, as the chat draws them. */
const blocksOf = ({ answer, failure, id, question }: AskClaudeTurn): ConversationBlock[] => {
  const missed = { at: 0, role: "system", text: failure ?? "" } as const;
  return [
    ConversationBlocks.bareOf({ id: `${id}:question`, isMine: true, text: question }),
    ...(answer ? [ConversationBlocks.bareOf({ id: `${id}:answer`, text: answer })] : []),
    ...(failure ? [{ key: `${id}:failure`, kind: "note", turn: missed } as const] : []),
  ];
};

// Numbered, so a "line 14" in the answer means the file's line 14 and lights the right row.
const promptOf = (anchor: SideAnchor, question: string): string => {
  const [first = 1] = anchor.lines ?? [];
  const rows = anchor.quote.split("\n");
  const width = String(first + rows.length - 1).length;
  const picked = anchor.lines
    ? `\`\`\`\n${rows.map((row, at) => `${String(first + at).padStart(width)}  ${row}`).join("\n")}\n\`\`\``
    : rows.map((row) => `> ${row}`).join("\n");
  return `About ${anchor.where}:\n\n${picked}\n\n${question}`;
};

// Claude cross-references other files, and "line 88 of guard.ts" must not light line 88 of this one.
const isElsewhere = (after: string, file: string): boolean => {
  const named = ELSEWHERE.exec(after)?.[1];
  return !!named && named.split("/").at(-1) !== file;
};

export interface AskClaudeRefsInOptions {
  text: string;
  file: string;
  next?: string;
}

const refsIn = ({ text, file, next = "" }: AskClaudeRefsInOptions): Array<string | LineRef> => {
  const out: Array<string | LineRef> = [];
  let last = 0;
  for (const match of text.matchAll(LINE_REF)) {
    const end = match.index + match[0].length;
    if (isElsewhere(text.slice(end) + next, file)) continue;
    const from = Number(match[1]);
    const to = Number(match[2] ?? match[1]);
    if (match.index > last) out.push(text.slice(last, match.index));
    out.push({ lines: [Math.min(from, to), Math.max(from, to)], text: match[0] });
    last = end;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};

const linesNamed = (file: string, answer?: string): LineSpan[] => {
  if (!answer) return [];
  return refsIn({ text: answer, file }).flatMap((part) => (typeof part === "string" ? [] : [part.lines]));
};

const textOf = (node?: Node): string => {
  if (!node) return "";
  if (typeof node === "string") return node;
  const [, , ...children] = node;
  return children.map((child) => textOf(child)).join("");
};

// Text nodes only, so a ref inside a code span or a fence stays code.
const withLineRefs = (nodes: Node[], file: string): Node[] =>
  ProseWords.mark(nodes, {
    split: (text, next) =>
      refsIn({ text, file, next: textOf(next) }).map((part) =>
        typeof part === "string" ? part : ["line-ref", { from: part.lines[0], to: part.lines[1] }, part.text],
      ),
    verbatim: VERBATIM,
  });

// The side Claude never saw this conversation, so the session must not read its answer as its own.
const handoverOf = ({ anchor, draft, turns }: SideThread): string => {
  const short = shorten(anchor.quote, QUOTE_MAX);
  const exchanges = turns.flatMap((turn) =>
    turn.answer ? [`I asked: ${turn.question}`, `Claude answered: ${turn.answer}`] : [],
  );
  const thread = [`I asked a blank Claude on the side about ${anchor.where} (“${short}”).`, ...exchanges].join("\n");
  return draft.trim() ? `${thread}\n\n${draft.trim()}` : thread;
};

export const SideQuestion = { blocksOf, handoverOf, linesNamed, promptOf, stateOf, withLineRefs };
