import { ringOf } from "~/composables/comment/spot";
import type { CommentHover, CommentOffer, CommentSpot } from "~/composables/comment/spot";
import type { FrameHit } from "~/types/frame";
import type { ElementPick } from "~~/shared/types/pick";

const QUOTE_MAX = 280;

/** Pointing at a page to say something about it, where `isHolding` says the arm belongs to a hold, `isHeld` that its key is down now, and `isWide` that ⌥ is. */
export const $comment = defineStore(() => {
  const sidecar = $sidecar();
  const sides = $sideQuestion();

  const isArmed = ref(false);
  const isHolding = ref(false);
  const isHeld = ref(false);
  const isWide = ref(false);
  const isInlineArmed = ref(false);
  const isInlineAsk = ref(false);
  const hover = ref<CommentHover>();
  const pick = ref<FrameHit>();
  const offered = shallowRef<CommentOffer>();
  const outlines = ref<Partial<Record<string, CommentHover[]>>>({});
  const rings = computed(() => Object.values(outlines.value).flatMap((one) => one ?? []));

  const canEdit = computed(() => {
    const key = pick.value?.key;
    return !!key && $composer().draft.blocks.some((one) => one.note?.mark === key && one.note.canEdit);
  });

  // Keyed by the frame that measured them, since a face kept mounted out of sight must not wipe a shown one's rings.
  const outline = (source: string, next: CommentHover[]): void => {
    if (!next.length && !outlines.value[source]?.length) return;
    outlines.value = { ...outlines.value, [source]: next };
  };

  const arm = (down = false): void => {
    if (!isArmed.value) isHolding.value = down;
    isHeld.value = down;
    isArmed.value = true;
  };

  const disarm = (): void => {
    isArmed.value = false;
    isHolding.value = false;
    isHeld.value = false;
    hover.value = undefined;
    pick.value = undefined;
  };

  const release = (): void => {
    isHeld.value = false;
    if (isHolding.value && !pick.value) disarm();
  };

  const light = (next?: CommentHover): void => {
    hover.value = next;
  };

  const select = (hit?: FrameHit): void => {
    pick.value = hit;
    hover.value = hit && ringOf(hit);
  };

  const compose = (element: ElementPick): void => {
    $composer().draft.attach({ id: element.id, label: element.label, pick: element, text: element.text });
  };

  /** A Sidecar view's note becomes a piece in the prompt at once. */
  const take = (at: CommentSpot): void => {
    const { block, canEdit, file, label, mark, page, path, slug, tell, top } = at;
    const quote = at.quote ?? at.excerpt;
    $composer().draft.attach({
      label,
      note: {
        anchor: slug && mark ? { block, label, page, quote, selector: path, slug } : undefined,
        block,
        canEdit,
        file,
        mark,
        path,
        quote,
        source: mark ? (slug ?? file ?? tell) : tell,
        top,
      },
      text: [quote && shorten(quote, QUOTE_MAX), tell].filter(Boolean).join("\n"),
    });
  };

  const offer = (next?: CommentOffer): void => {
    offered.value = next;
  };

  /** Takes back an offer only while it is still the one shown, since a later surface may have replaced it. */
  const withdraw = (mine?: CommentOffer): void => {
    if (mine && offered.value === mine) offered.value = undefined;
  };

  /** Takes the offered selection, false when there is none, so ⌘⇧K falls through to arming. */
  const openOffer = (): boolean => {
    const at = offered.value;
    if (!at) return false;
    offered.value = undefined;
    const key = sidecar.sessionKey;
    const { ask, message, quote = "", tell } = at.spot;
    const { spot } = at.bubble ?? {};
    if (ask && key) sides.open({ anchor: ask, key });
    else if (message && spot) $composer().remark.start({ remark: { message, note: "", quote, source: tell }, spot });
    else take(at.spot);
    return true;
  };

  /** Opens the inline edit panel at the pick, which takes its piece out of the prompt. */
  const edit = (): void => {
    isInlineAsk.value = true;
  };

  const dismiss = (): boolean => {
    if (!offered.value && !isArmed.value) return false;
    if (offered.value) offered.value = undefined;
    else disarm();
    return true;
  };

  return {
    arm,
    canEdit,
    compose,
    disarm,
    dismiss,
    edit,
    hover,
    isArmed,
    isHeld,
    isInlineArmed,
    isInlineAsk,
    isWide,
    light,
    offer,
    offered,
    openOffer,
    outline,
    pick,
    release,
    rings,
    select,
    take,
    withdraw,
  };
});
