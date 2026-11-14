import type { Node } from "comark";

// A # inside a word or a path, such as a URL fragment or an entity, never starts a channel.
const SLUG = /(?<![\p{L}\p{N}_&/#-])#([a-z0-9][a-z0-9-]*)(?![\p{L}\p{N}_-])/giu;
const VERBATIM = new Set([
  "a",
  "code",
  "pre",
  "channel-ref",
  "command-ref",
  "conversation-ref",
  "file-ref",
  "line-ref",
  "media-ref",
  "media-set",
  "mention-ref",
  "page-frame",
  "ticket-ref",
]);

const split = (text: string): Node[] => {
  const out: Node[] = [];
  let at = 0;
  for (const hit of text.matchAll(SLUG)) {
    if (hit.index > at) out.push(text.slice(at, hit.index));
    out.push(["channel-ref", { slug: (hit[1] ?? "").toLowerCase() }, hit[0]]);
    at = hit.index + hit[0].length;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
};

const withRefs = (nodes: Node[]): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (typeof node === "string") return split(node);
    const [tag, attrs, ...children] = node;
    if (!tag || VERBATIM.has(tag)) return [node];
    return [[tag, attrs, ...withRefs(children)]];
  });

export const ChannelRefs = { withRefs };
