import { useEventListener } from "@vueuse/core";
import type { CommentOffer, CommentOwner } from "~/composables/chrome/state";
import type { FramedPage } from "~/composables/frame";
import type { Maybe } from "~/composables/conversation/list";
import type { FrameHit, ViewBox } from "~/types/frame";
import type { WebHit, WebKey, WebSelection } from "~~/lib/web/page/protocol";
import type { FramedSaid } from "~~/lib/web/page/said";

type Layout = Extract<FramedSaid, { type: "layout" }>;

export interface CommentPickOptions {
  edit?: () => void;
  frame: Maybe<HTMLIFrameElement>;
  inset?: () => number;
  isOn?: () => boolean;
  owner: () => CommentOwner;
  page: FramedPage;
}

export interface CommentPick {
  clearPick: () => void;
  reset: () => void;
}

export const useCommentPick = ({
  edit,
  frame,
  inset = () => 0,
  isOn = () => true,
  owner,
  page,
}: CommentPickOptions): CommentPick => {
  const chrome = useChrome();
  const artifact = $artifact();
  const prompt = $prompt();

  let last: Layout | undefined;
  let selection: WebSelection | undefined;
  let offered: CommentOffer | undefined;
  let isRelocating = false;
  let raf = 0;

  // A frame on a face kept mounted out of sight has no box, and must not clear the ring a shown one lit.
  const isShown = (): boolean => !!frame.value?.getClientRects().length;

  // Only what every clipping ancestor leaves is on screen, so the ring never spills past the pane; grown, no island floats over it.
  const visibleBox = (el: HTMLElement): ViewBox => {
    let seen: ViewBox = {
      bottom: window.innerHeight,
      left: 0,
      right: window.innerWidth,
      top: artifact.isFull ? 0 : chrome.frame.insets.value.top,
    };
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(node);
      if (overflowX === "visible" && overflowY === "visible") continue;
      const box = node.getBoundingClientRect();
      seen = {
        bottom: Math.min(seen.bottom, box.bottom),
        left: Math.max(seen.left, box.left),
        right: Math.min(seen.right, box.right),
        top: Math.max(seen.top, box.top),
      };
    }
    return seen;
  };

  const hitOf = (hit: WebHit): FrameHit | undefined => {
    const el = frame.value;
    if (!el) return undefined;
    const box = el.getBoundingClientRect();
    return {
      clip: visibleBox(el),
      height: hit.height,
      key: hit.key,
      label: hit.label,
      left: hit.left,
      path: hit.path,
      text: hit.text,
      top: hit.top,
      viewLeft: box.left + hit.left,
      viewTop: box.top + hit.top,
      width: hit.width,
    };
  };

  const withdraw = (): void => {
    chrome.comment.withdraw(offered);
    offered = undefined;
  };

  // Placed again on every scroll, so the chip rides with the words and steps aside once they leave the pane.
  const offer = (): void => {
    const el = frame.value;
    const hit = selection && hitOf(selection.hit);
    if (!selection || !hit || !el) return withdraw();
    const box = el.getBoundingClientRect();
    const { bottom, left, right, top } = selection.end;
    const end = { bottom: bottom + box.top, left: left + box.left, right: right + box.left, top: top + box.top };
    const clip = visibleBox(el);
    if (end.bottom < clip.top || end.top > clip.bottom) return withdraw();
    offered = { end, spot: spotOf({ hit, owner: owner(), quote: selection.quote }) };
    chrome.comment.offer(offered);
  };

  const publish = (): void => {
    if (!isShown() || !last) return;
    const picked = last.picked && hitOf(last.picked);
    if (picked) chrome.comment.select(picked);
    const hot = last.hot && last.hot.key !== last.picked?.key ? hitOf(last.hot) : undefined;
    if (hot && last.hot) chrome.comment.light({ ...ringOf(hot), label: last.hot.name });
    else if (!last.picked && !last.hot) chrome.comment.light(undefined);
    if (selection) offer();
  };

  // The window's scroll and resize only move the frame, so the page's last layout is placed again rather than asked for.
  const schedule = (): void => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      publish();
    });
  };

  const clearPick = (): void => {
    chrome.comment.select(undefined);
    chrome.comment.light(undefined);
    if (last) last = { ...last, hot: undefined, picked: undefined };
    page.tell({ type: "held" });
  };

  const reset = (): void => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = undefined;
    selection = undefined;
    isRelocating = false;
    withdraw();
  };

  const greet = (): void => {
    if (!isOn()) return;
    const held = chrome.comment.pick.value;
    isRelocating = !!held;
    page.tell({ type: "arm", armed: chrome.comment.armed.value });
    page.tell({ type: "wide", wide: chrome.comment.wide.value });
    page.tell({ type: "inset", px: inset() });
    page.tell({ type: "held", hit: held && { path: held.path, text: held.text } });
  };

  const KEYS: Partial<Record<WebKey, () => void>> = {
    comment: () => {
      if (chrome.comment.openOffer()) return;
      if ((last?.picked || last?.hot) && edit) edit();
      else if (chrome.comment.armed.value) chrome.comment.disarm();
      else chrome.comment.arm();
    },
    escape: () => void chrome.dismiss(),
    full: () => artifact.toggleFull(),
    hold: () => chrome.comment.arm(true),
    narrow: () => chrome.comment.widen(false),
    release: () => chrome.comment.release(),
    wide: () => chrome.comment.widen(true),
  };

  page.on({
    key: ({ key }) => {
      if (isOn()) KEYS[key]?.();
    },
    layout: (said) => {
      if (!isOn()) return;
      if (isRelocating && !said.picked) chrome.comment.select(undefined);
      isRelocating = false;
      last = said;
      publish();
    },
    pick: ({ hit }) => {
      const got = isOn() && hitOf(hit);
      if (!got) return;
      if (last) last = { ...last, hot: hit, picked: hit };
      chrome.comment.select(got);
      chrome.comment.take(spotOf({ hit: got, owner: owner() }));
    },
    ready: greet,
    select: (said) => {
      if (!isOn()) return;
      selection = said.selection;
      offer();
    },
  });

  watch(inset, (px) => page.tell({ type: "inset", px }));
  watch(chrome.comment.pick, (hit) => {
    if (!hit) page.tell({ type: "held" });
  });
  watch(chrome.comment.armed, (armed) => {
    if (!isOn()) return;
    page.tell({ type: "arm", armed });
    if (!armed) clearPick();
  });
  watch(chrome.comment.wide, (wide) => page.tell({ type: "wide", wide }));
  watch(
    () => prompt.blocks.some((one) => one.note?.mark),
    (isWaiting) => {
      if (!isWaiting) clearPick();
    },
  );
  useEventListener(window, "scroll", schedule, { capture: true, passive: true });
  useEventListener(window, "resize", schedule);
  onScopeDispose(reset);

  return { clearPick, reset };
};
