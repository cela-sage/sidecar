import type { FrameHit, ViewBox } from "~/types/frame";
import type { SideAnchor } from "~/utils/side-question";

export interface CommentTarget {
  block?: string;
  chat?: string;
  excerpt?: string;
  file?: string;
  kind: string;
  label: string;
  mark?: string;
  page?: string;
  path?: string;
  quote?: string;
  tell: string;
  top?: number;
}

export interface CommentHover {
  height: number;
  label: string;
  left: number;
  top: number;
  width: number;
  x: number;
  y: number;
}

export interface CommentSpot extends CommentTarget {
  ask?: SideAnchor;
  canEdit?: boolean;
  slug?: string;
}

export interface CommentOwner {
  canAsk?: boolean;
  canEdit?: boolean;
  file?: string;
  slug?: string;
}

export interface CommentOffer {
  end: ViewBox;
  spot: CommentSpot;
}

export interface SpotOptions {
  hit: FrameHit;
  owner?: CommentOwner;
  quote?: string;
}

export const ringOf = (hit: FrameHit): CommentHover => {
  const clip = hit.clip ?? { bottom: Infinity, left: -Infinity, right: Infinity, top: -Infinity };
  const top = Math.max(hit.viewTop, clip.top);
  const left = Math.max(hit.viewLeft, clip.left);
  const bottom = Math.min(hit.viewTop + hit.height, clip.bottom);
  const right = Math.min(hit.viewLeft + hit.width, clip.right);
  return {
    height: Math.max(0, bottom - top),
    label: hit.label || hit.path,
    left,
    top,
    width: Math.max(0, right - left),
    x: Math.min(right + 12, window.innerWidth - 360),
    y: top,
  };
};

export const spotOf = ({ hit, owner = {}, quote }: SpotOptions): CommentSpot => {
  const { canAsk = false, canEdit = false, file = hit.page, slug } = owner;
  const label = hit.label || hit.path;
  const words = quote ?? hit.text;
  const what = quote ? "a passage in" : "a block of";
  return {
    ask:
      canAsk && slug
        ? {
            block: hit.text,
            label,
            mark: hit.key,
            path: file,
            place: slug,
            quote: words,
            surface: "artifact",
            top: hit.top,
            where: hit.page
              ? `${what} the live page ${hit.page}`
              : `${what} the artifact ${slug}${file ? ` (${file})` : ""}`,
          }
        : undefined,
    block: hit.text,
    canEdit: canEdit && !quote,
    excerpt: words,
    file,
    kind: quote ? "selection" : "block",
    label,
    mark: hit.key,
    page: hit.page,
    path: hit.path,
    quote: words,
    slug,
    tell: [hit.path, file].filter(Boolean).join(" · ") || "On this block",
    top: hit.top,
  };
};
