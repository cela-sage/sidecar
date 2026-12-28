import { uniqWith } from "es-toolkit";
import type { MessageAttachment } from "../../types/conversation/turn/message.ts";
import { Spans, type FoundSpan } from "../spans.ts";

export interface PullRequest {
  number: string;
  repo?: string;
}

export interface LinkedWords {
  text: string;
  attached: MessageAttachment[];
}

const ADDRESS = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)(?:[/?#][\w./?#=&%-]*[\w=&%-])?/g;
const REF = /(?<![\w./-])([\w.-]+\/[\w.-]+)#(\d+)\b/g;
const NAMED = /\b(?:gh pr \w+|pull request|PR)\s+#?(\d+)\b/gi;
const ONLY_NAMED = /^(?:the )?(?:pull request|PR)?\s*#?\d+$/i;
const LEAD = String.raw`(?:(?:\bthe )?\b(?:pull request|PR)(?: #?\d+)?:? )?`;
const PART = String.raw`(?<=^|\n):{2,}(?!question\b)[\w-][\s\S]*?\n:{2,}[ \t]*(?=\n|$)`;
const LINK = new RegExp(
  String.raw`${PART}|(?<code>\`+)[\s\S]*?\k<code>|${LEAD}(?:\[(?<label>[^\]\n]+)\]\((?<linked>${ADDRESS.source})\)|<?(?<bare>${ADDRESS.source})>?)`,
  "gi",
);
const OPENS = /(?:^|[\n.!?:])\s*$/;
const CLOSES = /^[ \t]*(?:$|\n)/;
const GONE = "\0";
const BEFORE_GONE = /:?\s*\0/g;
const STARTS = /(?:^|[\n.!?])\s*$/;

const inText = (text: string): PullRequest[] => [
  ...[ADDRESS, REF].flatMap((named) => [...text.matchAll(named)].map(([, repo, number = ""]) => ({ number, repo }))),
  ...[...text.matchAll(NAMED)].map(([, number = ""]) => ({ number })),
];

const isSame = (one: PullRequest, other: PullRequest): boolean =>
  one.number === other.number && (!one.repo || !other.repo || one.repo === other.repo);

const isShared = (text: string, other: string): boolean => {
  const named = inText(other);
  return inText(text).some((one) => named.some((two) => isSame(one, two)));
};

const nameOf = (url: string): string => `PR ${inText(url)[0]?.number}`;

const linkOf = (url: string): MessageAttachment => ({ kind: "link", url, title: nameOf(url) });

const urlOf = ({ hit }: FoundSpan): string | undefined => hit.groups?.linked ?? hit.groups?.bare;

interface Placed {
  isOnly: boolean;
  text: string;
}

// The attachment names the pull request, so an address alone at the end of a line goes, and one inside a sentence reads as "the PR".
const wordsFor = (span: FoundSpan, { isOnly, text }: Placed): string => {
  const { hit, end, start } = span;
  const url = urlOf(span);
  const label = hit.groups?.label;
  if (!url) return hit[0];
  if (label && !ONLY_NAMED.test(label)) return label;
  const before = text.slice(0, start);
  if (OPENS.test(before) && CLOSES.test(text.slice(end))) return GONE;
  if (!isOnly) return nameOf(url);
  return STARTS.test(before) ? "The PR" : "the PR";
};

const attach = ({ text, attached }: LinkedWords): LinkedWords => {
  const spans = Spans.of(text, LINK);
  const urls = uniqWith(
    spans.flatMap((span) => urlOf(span) ?? []),
    isShared,
  );
  if (!urls.length) return { text, attached };
  const isAttached = (url: string): boolean => attached.some((one) => one.kind === "link" && isShared(one.url, url));
  const placed = { isOnly: urls.length === 1, text };
  const words = Spans.cut({ text, spans, partOf: (span) => wordsFor(span, placed), wordsOf: (said) => said }).join("");
  return {
    text: words.replace(BEFORE_GONE, "").trim(),
    attached: [...attached, ...urls.filter((url) => !isAttached(url)).map(linkOf)],
  };
};

export const PullRequests = { attach, isShared };
