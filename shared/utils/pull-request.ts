import type { MessageAttachment } from "../types/conversation/turn/message.ts";

export interface PullRequest {
  number: string;
  repo?: string;
}

export interface LinkedWords {
  text: string;
  attached: MessageAttachment[];
}

const ADDRESS = /https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/pull\/(\d+)(?:[/?#][\w./?#=&%-]*[\w=&%-])?/g;
const NAMED = /\b(?:gh pr \w+|pull request|PR)\s+#?(\d+)\b/gi;
const LINK = new RegExp(String.raw`(\`+)[\s\S]*?\1|\[([^\]\n]+)\]\((${ADDRESS.source})\)|<?(${ADDRESS.source})>?`, "g");

const inText = (text: string): PullRequest[] => [
  ...[...text.matchAll(ADDRESS)].map(([, repo, number = ""]) => ({ number, repo })),
  ...[...text.matchAll(NAMED)].map(([, number = ""]) => ({ number })),
];

const isSame = (one: PullRequest, other: PullRequest): boolean =>
  one.number === other.number && (!one.repo || !other.repo || one.repo === other.repo);

const isShared = (text: string, other: string): boolean => {
  const named = inText(other);
  return inText(text).some((one) => named.some((two) => isSame(one, two)));
};

const linkOf = (url: string): MessageAttachment => ({
  kind: "link",
  url,
  title: `Pull request ${inText(url)[0]?.number}`,
});

const attach = ({ text, attached }: LinkedWords): LinkedWords => {
  const urls: string[] = [];
  const isAttached = (url: string): boolean =>
    [...urls, ...attached.flatMap((one) => (one.kind === "link" ? one.url : []))].some((one) => isShared(one, url));
  const words = text.replace(LINK, (raw, _code, label, linked, _repo, _number, bare) => {
    const url: string | undefined = linked ?? bare;
    if (!url) return raw;
    if (!isAttached(url)) urls.push(url);
    return label ?? (raw === text.trim() ? "" : `pull request ${inText(url)[0]?.number}`);
  });
  return { text: words.trim(), attached: [...attached, ...urls.map(linkOf)] };
};

export const PullRequests = { attach, isShared };
