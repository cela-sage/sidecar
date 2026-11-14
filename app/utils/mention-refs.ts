import type { Node } from "comark";
import { Handles, type MentionRef } from "../../shared/utils/handles.ts";

interface Hidden {
  text: string;
  nodes: Node[];
}

interface Reading {
  hidden: Hidden;
  withHandles?: boolean;
}

const PLACEHOLDER = /(\d+)/g;
const VERBATIM = new Set(["code", "pre", "mention-ref", "conversation-ref", "ticket-ref"]);

const nodeOf = ({ kind, id }: MentionRef, raw: string): Node =>
  kind === "ticket" ? ["ticket-ref", { slug: id }, raw] : ["conversation-ref", { conversation: id }, raw];

// The parser reads [Title] as a span and splits the text around it, so a ref has to leave the source before it is parsed.
const hide = (text: string): Hidden => {
  const nodes: Node[] = [];
  let hidden = "";
  let at = 0;
  for (const ref of Handles.refs(text)) {
    if (ref.start < at) continue;
    hidden += `${text.slice(at, ref.start)}${nodes.length}`;
    nodes.push(nodeOf(ref, text.slice(ref.start, ref.end)));
    at = ref.end;
  }
  return { text: hidden + text.slice(at), nodes };
};

const handlesIn = (text: string): Node[] => {
  const out: Node[] = [];
  let at = 0;
  for (const { start, end, word } of Handles.of(text)) {
    if (start > at) out.push(text.slice(at, start));
    out.push(["mention-ref", { word }, text.slice(start, end)]);
    at = end;
  }
  if (at < text.length) out.push(text.slice(at));
  return out;
};

const split = (text: string, { hidden, withHandles = false }: Reading): Node[] => {
  const plain = (part: string): Node[] => {
    if (withHandles) return handlesIn(part);
    return part ? [part] : [];
  };
  const out: Node[] = [];
  let at = 0;
  for (const hit of text.matchAll(PLACEHOLDER)) {
    const node = hidden.nodes[Number(hit[1])];
    out.push(...plain(text.slice(at, hit.index)), ...(node ? [node] : []));
    at = hit.index + hit[0].length;
  }
  return [...out, ...plain(text.slice(at))];
};

// Handles is the server's own reader, so what a post marks is what it notified. Who a word reaches is read at draw time.
const withMentions = (nodes: Node[], reading: Reading): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (typeof node === "string") return split(node, reading);
    const [tag, attrs, ...children] = node;
    if (!tag || VERBATIM.has(tag)) return [node];
    return [[tag, attrs, ...withMentions(children, reading)]];
  });

export const MentionRefs = { hide, withMentions };
