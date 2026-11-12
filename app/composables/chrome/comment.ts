import type { Chrome } from "~/composables/useChrome";
import type { FrameHit } from "~/types/frame";
import type { ArtifactReviewReply } from "~~/shared/types/artifact";
import { clamp, POPOVER_H, POPOVER_W, ringOf, spotOf } from "./comment-spot";
import type { CommentHover, CommentOffer, CommentOwner, CommentSpot } from "./comment-spot";

export interface PersistOptions {
  at: CommentSpot;
  body: string;
  id?: string;
}

// Distinct from `holding`: that says the arm belongs to a hold, this says the key is down right now.
export const useComment = (toast: Chrome["toast"]): Pick<Chrome, "comment" | "dismiss"> => {
  const tray = useTray();
  const sc = useSidecar();
  const sides = $sideQuestion();

  const armed = useState<boolean>("sc:cmt-armed", () => false);
  const holding = useState<boolean>("sc:cmt-hold", () => false);
  const held = useState<boolean>("sc:cmt-held", () => false);
  const spot = useState<CommentSpot | undefined>("sc:cmt-spot");
  const hover = useState<CommentHover | undefined>("sc:cmt-hover");
  const pick = useState<FrameHit | undefined>("sc:cmt-pick");
  const offered = useState<CommentOffer | undefined>("sc:cmt-offer");
  const wide = useState<boolean>("sc:cmt-wide", () => false);

  const disarm = (): void => {
    armed.value = false;
    holding.value = false;
    held.value = false;
    spot.value = undefined;
    hover.value = undefined;
    pick.value = undefined;
  };

  // A held arm ends with its popover; one armed from the button survives, so several
  // things can be commented on in a row.
  const close = (): void => {
    spot.value = undefined;
    if (holding.value) disarm();
  };

  // One step, because a picked block that then asks for a second click is the whole friction.
  const compose = (hit: FrameHit, owner?: CommentOwner): void => {
    pick.value = hit;
    hover.value = ringOf(hit);
    offered.value = undefined;
    spot.value = spotOf({ hit, owner });
  };

  // Under the selection's last line rather than the block, which can be a screen tall.
  const openOffer = (): boolean => {
    const at = offered.value;
    if (!at) return false;
    offered.value = undefined;
    spot.value = {
      ...at.spot,
      x: clamp({ at: at.end.left, box: POPOVER_W }),
      y: clamp({ at: at.end.bottom + 8, axis: window.innerHeight, box: POPOVER_H }),
    };
    return true;
  };

  const save = (text: string): void => {
    const at = spot.value;
    const body = text.trim();
    if (!at || !body) return;
    const elementSource = at.excerpt ? `${at.tell} — “${at.excerpt}”` : at.tell;
    const id = tray.add({
      block: at.block,
      file: at.file,
      kind: at.mark ? "comment" : "element",
      mark: at.mark,
      path: at.path,
      quote: at.quote ?? at.excerpt,
      source: at.mark ? (at.slug ?? at.file ?? at.tell) : elementSource,
      text: body,
      top: at.top,
    });
    close();
    pick.value = undefined;
    hover.value = undefined;
    toast("In the tray · Send notes hands it to Claude");
    void persist({ at, body, id });
  };

  const ask = (text: string): void => {
    const at = spot.value;
    const question = text.trim();
    const key = sc.sessionKey.value;
    if (!at?.ask || !question || !key) return;
    sides.ask({ anchor: at.ask, key, question });
    close();
    pick.value = undefined;
    hover.value = undefined;
  };

  // A page with no review seed stays tray-only; the card still resolves locally.
  const persist = async ({ at, body, id }: PersistOptions): Promise<void> => {
    const { slug } = at;
    if (!slug || !at.mark) return;
    const got = await $fetch<ArtifactReviewReply>(`/api/artifacts/${slug}/review`, {
      body: {
        action: "create",
        anchor: {
          label: at.label,
          page: at.page && Web.addressOf(at.page),
          quote: at.quote ?? at.excerpt,
          sel: at.path,
          text: at.block,
        },
        body,
      },
      method: "POST",
    }).catch(() => undefined);
    if (!got) return;
    if (id && got.thread) tray.patch(id, { thread: got.thread.id });
    if (sc.artifact.value?.slug === slug) sc.artifact.value = { ...sc.artifact.value, threads: got.threads };
  };

  const dismiss = (): boolean => {
    if (spot.value) {
      close();
      return true;
    }
    if (offered.value) {
      offered.value = undefined;
      return true;
    }
    if (pick.value) {
      pick.value = undefined;
      hover.value = undefined;
      return true;
    }
    if (armed.value) {
      disarm();
      return true;
    }
    return false;
  };

  return {
    comment: {
      arm: (down = false) => {
        if (!armed.value) holding.value = down;
        held.value = down;
        armed.value = true;
        spot.value = undefined;
      },
      armed,
      ask,
      close,
      compose,
      disarm,
      held,
      hover,
      light: (next) => {
        hover.value = next;
      },
      offer: (next) => {
        offered.value = next;
      },
      offered,
      open: (at) => {
        offered.value = undefined;
        spot.value = at;
      },
      openOffer,
      withdraw: (mine) => {
        if (mine && toRaw(offered.value) === mine) offered.value = undefined;
      },
      pick,
      release: () => {
        held.value = false;
        if (holding.value && !spot.value && !pick.value) disarm();
      },
      save,
      select: (hit) => {
        pick.value = hit;
        hover.value = hit && ringOf(hit);
      },
      spot,
      wide,
      widen: (on) => {
        if (wide.value !== on) wide.value = on;
      },
    },
    dismiss,
  };
};
