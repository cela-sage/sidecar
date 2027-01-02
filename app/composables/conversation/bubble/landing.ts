import type { Talk } from "../talk.ts";

export interface ChatLanding {
  card?: number;
  spot: string;
}

export interface ChatLandingOptions {
  land: (place: ChatLanding, onLanded: () => void) => void;
  talk: Talk;
}

/** Brings the chat to the message or the card it was opened at, back through its older pages where that stands there. */
export const useChatLanding = ({ land, talk }: ChatLandingOptions): void => {
  const { live } = talk;
  if (!live) return;
  const follow = $follow();
  const at = computed(() => (follow.landing?.key === talk.key.value ? follow.landing.at : undefined));

  const place = computed((): ChatLanding | undefined => {
    const turn = at.value?.turn;
    const block = talk.blocks.value.find(
      (one) => one.kind === "said" && turn && [one.turn.id, one.turn.ref].includes(turn),
    );
    return block?.kind === "said" ? { card: at.value?.card, spot: ChatSpot.of(block.turn) } : undefined;
  });

  // One chat can stand on the page twice, out of sight in its other place, and only the one shown says it has landed.
  const step = (): void => {
    if (!at.value || !live.isReplayed.value) return;
    if (place.value) land(place.value, follow.landed);
    else if (live.hasOlder.value) void live.older();
  };

  watch([at, place, live.isReplayed, talk.blocks], step, { flush: "post", immediate: true });
};
