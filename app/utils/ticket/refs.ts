import type { Node } from "comark";
import type { ArtifactMeta } from "~~/shared/types/artifact";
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

const split = (text: string, ids: Set<string>): Node[] => {
  const out: Node[] = [];
  let at = 0;
  for (const hit of text.matchAll(ID)) {
    if (!ids.has(hit[0])) continue;
    if (hit.index > at) out.push(text.slice(at, hit.index));
    out.push(["tag", { ticket: hit[0] }, hit[0]]);
    at = hit.index + hit[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
};

const withRefs = (nodes: Node[], ids: Set<string>): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!ids.size) return [node];
    if (typeof node === "string") return split(node, ids);
    const [tag, attrs, ...children] = node;
    if (!tag || VERBATIM.has(tag)) return [node];
    return [[tag, attrs, ...withRefs(children, ids)]];
  });

export const TicketRefs = { idsOf, withRefs };
