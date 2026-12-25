<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import { clamp } from "es-toolkit";
import type { CSSProperties } from "vue";
import type { CommentOffer } from "~/composables/comment/spot";

const { offer } = defineProps<{ offer: CommentOffer }>();

const comment = $comment();
const layout = $layout();
const { draft } = $composer();
const talker = useTalker(() => draft.key);

// Room for the chip above the line, and its widest label, so it never clips at the top or the inline start.
const LIFT = 40;
const CHIP_W = 72;
const EDGE = 12;
const GAP = 8;

const isAsk = computed(() => !!offer.spot.ask);
const side = computed((): "above" | "below" | "left" | "right" => {
  if (offer.bubble) return offer.bubble.side === "mine" ? "left" : "right";
  return offer.end.top - LIFT < layout.stageTop ? "below" : "above";
});
const place = computed((): CSSProperties => {
  const { bubble, end } = offer;
  if (bubble) {
    const left = bubble.side === "mine" ? bubble.left - GAP : bubble.right + GAP;
    return { left: `${left}px`, top: `${(end.top + end.bottom) / 2}px` };
  }
  const left = clamp(end.right, CHIP_W + EDGE, window.innerWidth - EDGE);
  return { left: `${left}px`, top: `${side.value === "below" ? end.bottom : end.top}px` };
});
</script>

<template>
  <!-- mousedown would collapse a selection in the app's own document before the click lands. -->
  <div class="chip" data-region="select-ask" :data-place="side" :style="place">
    <Tooltip kbd="⌘⇧K" :label="isAsk ? 'Ask on the side' : `Note for ${talker.name}`">
      <Button size="sm" @mousedown.prevent @click="comment.openOffer()">{{ isAsk ? "Ask" : "Note" }}</Button>
    </Tooltip>
  </div>
</template>

<style scoped>
.chip {
  @apply pointer-events-auto fixed z-35 -mt-1.5 -translate-x-full -translate-y-full;
}

.chip[data-place="below"] {
  @apply mt-1.5 translate-y-0;
}

.chip:is([data-place="left"], [data-place="right"]) {
  @apply mt-0 -translate-y-1/2;
}

.chip[data-place="right"] {
  @apply translate-x-0;
}
</style>
