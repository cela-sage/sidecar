import type { Node } from "comark";
import type { ArtifactMeta } from "~~/shared/types/artifact";
import { Spans } from "../../../shared/utils/spans.ts";
import { ProseWords } from "../markdown/ref/words.ts";
import { TicketBoard } from "./board.ts";

const ID = /(?<![\w/#-])[A-Z][A-Z0-9]*-\d+(?![\w-])/g;
const VERBATIM = new Set([
  "a",
  "code",
  "pre",
  "command-ref",
  "line-ref",
  "media-ref",
  "media-set",
  "mention-ref",
  "tag",
]);

// A renumbered ticket keeps answering to the ids it had, so an old id in an old reply still resolves.
const idsOf = (catalogue: ArtifactMeta[]): Set<string> =>
  new Set(
    catalogue
      .filter(TicketBoard.isTicket)
      .flatMap((meta) => [meta.task.id, ...(meta.task.was ?? [])].flatMap((id) => (id ? [id] : []))),
  );

const split = (text: string, ids: Set<string>): Node[] =>
  Spans.cut({
    text,
    spans: Spans.of(text, ID).filter(({ hit }) => ids.has(hit[0])),
    partOf: (_span, raw): Node => ["tag", { ticket: raw }, raw],
    wordsOf: (words) => words,
  });

const withRefs = (nodes: Node[], ids: Set<string>): Node[] =>
  ids.size ? ProseWords.mark(nodes, { split: (text) => split(text, ids), verbatim: VERBATIM }) : nodes;

export const TicketRefs = { idsOf, withRefs };
