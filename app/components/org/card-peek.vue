<script lang="ts" setup>
import type { AgentCardInfo } from "~/utils/agent-icons";

type Side = "below" | "left" | "right";

const CARD_W = 288;
const GAP = 8;

const PLACE: Record<Side, (box: DOMRect) => { left: number; top: number }> = {
  below: (box) => ({ left: box.left, top: box.bottom + GAP }),
  left: (box) => ({ left: box.left - GAP - CARD_W, top: box.top - GAP }),
  right: (box) => ({ left: box.right + GAP, top: box.top - GAP }),
};

const {
  card,
  icon,
  isHome = false,
  side = "below",
} = defineProps<{ card?: AgentCardInfo; icon?: number; isHome?: boolean; side?: Side }>();
const emit = defineEmits<{ open: [] }>();

const shown = computed(() => (card && typeof icon === "number" ? { card, icon } : undefined));

const { at, close, enter, hold, leave } = useHoverCard({
  place: (box) => {
    const placed = PLACE[side](box);
    return { ...placed, left: Math.max(GAP, Math.min(placed.left, window.innerWidth - CARD_W - GAP)) };
  },
  lights: () => (isHome ? undefined : card?.key),
});

const open = (): void => {
  close();
  emit("open");
};
</script>

<template>
  <span class="card-peek" @mouseenter="shown && enter($event)" @mouseleave="shown && leave()">
    <slot />
    <OrgFloat v-if="shown" :at="at" @hold="hold" @leave="leave">
      <OrgAgentCard :card="shown.card" :icon="shown.icon" @open="open" />
    </OrgFloat>
  </span>
</template>

<style scoped>
.card-peek {
  @apply inline-flex min-w-0 items-center;
}
</style>
