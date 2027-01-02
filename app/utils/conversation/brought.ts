import type { MessageAttachment } from "~~/shared/types/conversation/turn/message";

type Kind = MessageAttachment["kind"];
type Opened = Extract<MessageAttachment, { kind: "agent" | "file" | "link" | "ticket" }>;
type Shown = Exclude<MessageAttachment, Opened>;

export interface BroughtParts {
  media: string[];
  opened: Opened[];
  pages: string[];
  shown: Shown[];
}

const OPENED = new Set<Kind>(["agent", "file", "link", "ticket"]);
const WIDE = new Set<Kind>(["code", "coming", "command"]);
const MEDIA = new Set<FileKind | undefined>(["audio", "image", "video"]);

const isOpened = (one: MessageAttachment): one is Opened => OPENED.has(one.kind);

/** What a message brings, in the order it stands in its bubble: looked at first, then used right there, then opened. */
const sorted = (attached: MessageAttachment[]): BroughtParts => {
  const out: BroughtParts = { media: [], opened: [], pages: [], shown: [] };
  for (const one of attached) {
    const file = one.kind === "file" ? FileKind.of(one.path) : undefined;
    if (one.kind === "file" && MEDIA.has(file)) out.media.push(one.path);
    else if (one.kind === "file" && file === "page") out.pages.push(one.path);
    else if (isOpened(one)) out.opened.push(one);
    else out.shown.push(one);
  }
  return out;
};

const isWide = (attached: MessageAttachment[]): boolean => attached.some(({ kind }) => WIDE.has(kind));

const hasLook = (attached: MessageAttachment[]): boolean => {
  const { media, pages } = sorted(attached);
  return !!media.length || !!pages.length;
};

export const Brought = { hasLook, isWide, sorted };
