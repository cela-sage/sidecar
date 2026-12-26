<script lang="ts" setup>
import type { AgentTalk } from "~/composables/conversation/talk";

const MOST = 600;
const AROUND = 200;

const { color, talk } = defineProps<{ color?: string; talk: AgentTalk }>();

const chief = $chief();
const layout = $layout();
const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const top = useTemplateRef<HTMLElement>("top");

const { height } = useTallChat({
  column,
  lastOf: () => (talk.pending.value.at(-1)?.at ?? talk.blocks.value.at(-1)?.key)?.toString(),
  most: () => Math.min(MOST, layout.height - AROUND),
  scroller,
});
useOlderPages({ live: talk.live, scroller, top });
const { isAtEnd } = useChatColumn({ column, keyOf: () => talk.key.value, scroller });

const isBrief = ref(false);
watch(
  () => chief.place,
  (place) => (isBrief.value = place === "moving" && isAtEnd()),
  { flush: "sync" },
);
</script>

<template>
  <div
    ref="scroller"
    class="said"
    aria-live="polite"
    data-region="prompt-said"
    :data-brief="isBrief"
    :data-recalled="chief.isRecalled"
    :data-tall="!!height"
    :style="{ '--ink-who': color ?? 'initial', height: height && `${height}px` }"
  >
    <div ref="column" class="column">
      <div v-if="chief.isRecalled" ref="top" />
      <ConversationStream has-times :is-at-end="isAtEnd" :talk="talk" />
    </div>
  </div>
</template>

<style scoped>
.said {
  @apply @container/conversation flex max-h-85 scrollbar-none flex-col-reverse overflow-y-auto overscroll-none [--ink-fill:var(--surface)] [--surface-raised:var(--surface)];
  mask: linear-gradient(transparent, #000 --spacing(4.5));
}

.said[data-tall="true"] {
  @apply max-h-150;
}

.said :deep(.ink-bubble) {
  --ink-fill: var(--line);
}

.said:has(+ :not(:empty)) {
  @apply max-h-20;
}

.said[data-brief="true"] > .column > :nth-last-child(n + 17) {
  @apply hidden;
}

.column {
  @apply flex flex-none flex-col gap-3;
}

.column:has(> *) {
  @apply px-2 pt-4.5 pb-2;
}

.said[data-recalled="false"] .column > :deep(.stamp:first-child) {
  @apply hidden;
}
</style>
