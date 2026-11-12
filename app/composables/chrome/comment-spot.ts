import type { FrameHit, ViewBox } from "~/types/frame";
import type { SideAnchor } from "~/utils/ask-claude";

/** Every field is read off the element's own `data-cmt-*`: chrome cannot describe what another domain drew. */
export interface CommentTarget {
  block?: string;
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
  /** Set only by a surface that has somewhere to show the answer. */
  ask?: SideAnchor;
  canEdit?: boolean;
  slug?: string;
  x: number;
  y: number;
}

// Given by the surface, since the held slug is whichever face asserted it last.
export interface CommentOwner {
  canAsk?: boolean;
  canEdit?: boolean;
  file?: string;
  slug?: string;
}

/** A live text selection the chip offers to ask about; `end` is its last line in the window. */
export interface CommentOffer {
  end: ViewBox;
  spot: CommentSpot;
}

export interface SpotOptions {
  hit: FrameHit;
  owner?: CommentOwner;
  quote?: string;
}

export const POPOVER_W = 420;
export const POPOVER_H = 300;
const EDGE = 12;

export interface ClampOptions {
  at: number;
  axis?: number;
  box: number;
}

export const clamp = ({ at, axis = window.innerWidth, box }: ClampOptions): number => {
  return Math.max(EDGE, Math.min(at, axis - box - EDGE));
};

// Cut to what is on screen, so a tall block scrolled half out never rings the header or the islands above it.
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

// Edit rewrites the picked block, and a selection picks none.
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
    x: clamp({ at: hit.viewLeft, box: POPOVER_W }),
    y: clamp({ at: hit.viewTop + hit.height + 8, axis: window.innerHeight, box: POPOVER_H }),
  };
};
