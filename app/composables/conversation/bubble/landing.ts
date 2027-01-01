import type { Talk } from "../talk.ts";

export interface ChatLandingOptions {
  land: (spot: string, onLanded: () => void) => void;
  talk: Talk;
}

/** Brings the chat to the message or the card it was opened at, back through its older pages where that stands there. */
export const useChatLanding = ({ land, talk }: ChatLandingOptions): void => {
  const { live } = talk;
  if (!live) return;
  const follow = $follow();
  const pageOf = usePageNames();
  const at = computed(() => (follow.landing?.key === talk.key.value ? follow.landing.at : undefined));

  const spot = computed(() => {
    const block = at.value && talk.blocks.value.find((one) => one.kind === "said" && one.turn.id === at.value?.turn);
    if (block?.kind !== "said") return undefined;
    const pieces = Bubbles.ofTurn(block.turn, { pageOf });
    const cards = pieces.flatMap(({ kind }, nth) => (kind === "card" ? [nth] : []));
    const { card } = at.value ?? {};
    return ChatSpot.of(block.turn, typeof card === "number" ? (cards[card] ?? pieces.length - 1) : 0);
  });

  // One chat can stand on the page twice, out of sight in its other place, and only the one shown says it has landed.
  const step = (): void => {
    if (!at.value || !live.isReplayed.value) return;
    if (spot.value) land(spot.value, follow.landed);
    else if (live.hasOlder.value) void live.older();
  };

  watch([at, spot, live.isReplayed, talk.blocks], step, { flush: "post", immediate: true });
};
