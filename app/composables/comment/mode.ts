import type { Chrome } from "~/composables/chrome/state";
import type { FrameHit } from "~/types/frame";
import type { ElementPick } from "~~/shared/types/pick";
import { ringOf } from "./spot";
import type { CommentHover, CommentOffer, CommentSpot } from "./spot";

const QUOTE_MAX = 280;

// Distinct from `holding`: that says the arm belongs to a hold, this says the key is down right now.
export const useComment = (): Pick<Chrome, "comment" | "dismiss"> => {
  const sidecar = $sidecar();
  const sides = $sideQuestion();

  const armed = useState<boolean>("sc:cmt-armed", () => false);
  const holding = useState<boolean>("sc:cmt-hold", () => false);
  const held = useState<boolean>("sc:cmt-held", () => false);
  const hover = useState<CommentHover | undefined>("sc:cmt-hover");
  const pick = useState<FrameHit | undefined>("sc:cmt-pick");
  const offered = useState<CommentOffer | undefined>("sc:cmt-offer");
  const wide = useState<boolean>("sc:cmt-wide", () => false);

  const disarm = (): void => {
    armed.value = false;
    holding.value = false;
    held.value = false;
    hover.value = undefined;
    pick.value = undefined;
  };

  const compose = (element: ElementPick): void => {
    $prompt().attach({ id: element.id, label: element.label, pick: element, text: element.text });
  };

  const take = (at: CommentSpot): void => {
    const quote = at.quote ?? at.excerpt;
    $prompt().attach({
      label: at.label,
      note: {
        anchor:
          at.slug && at.mark
            ? {
                block: at.block,
                label: at.label,
                page: at.page,
                quote,
                selector: at.path,
                slug: at.slug,
              }
            : undefined,
        block: at.block,
        canEdit: at.canEdit,
        file: at.file,
        mark: at.mark,
        path: at.path,
        quote,
        source: at.mark ? (at.slug ?? at.file ?? at.tell) : at.tell,
        top: at.top,
      },
      text: [quote && shorten(quote, QUOTE_MAX), at.tell].filter(Boolean).join("\n"),
    });
  };

  const openOffer = (): boolean => {
    const at = offered.value;
    if (!at) return false;
    offered.value = undefined;
    const key = sidecar.sessionKey;
    const { ask, message, quote = "", tell } = at.spot;
    const { spot } = at.bubble ?? {};
    if (ask && key) sides.open({ anchor: ask, key });
    else if (message && spot) $prompt().remark({ remark: { message, note: "", quote, source: tell }, spot });
    else take(at.spot);
    return true;
  };

  const canEdit = computed(() => {
    const key = pick.value?.key;
    return !!key && $prompt().blocks.some((one) => one.note?.mark === key && one.note.canEdit);
  });

  const edit = (): void => {
    $comment().isInlineAsk = true;
  };

  const dismiss = (): boolean => {
    if (offered.value) {
      offered.value = undefined;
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
      },
      armed,
      canEdit,
      compose,
      disarm,
      edit,
      held,
      hover,
      light: (next) => {
        hover.value = next;
      },
      offer: (next) => {
        offered.value = next;
      },
      offered,
      openOffer,
      withdraw: (mine) => {
        if (mine && toRaw(offered.value) === mine) offered.value = undefined;
      },
      pick,
      release: () => {
        held.value = false;
        if (holding.value && !pick.value) disarm();
      },
      select: (hit) => {
        pick.value = hit;
        hover.value = hit && ringOf(hit);
      },
      take,
      wide,
      widen: (on) => {
        if (wide.value !== on) wide.value = on;
      },
    },
    dismiss,
  };
};
