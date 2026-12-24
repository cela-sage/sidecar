<script lang="ts" setup>
import { RuleEditor } from "@cela/design";
import type { DraftDomain, Size } from "~/utils/project";

const { domain, room } = defineProps<{ domain: DraftDomain; room: Size }>();

const rules = $projectRule();
const { guess, isWritten, lines, parts, proposed, shape, takers } = useLeadRules(() => domain);

const agent = computed(() => faceOf({ name: domain.lead, role: "DL" }));
const isAsked = computed(() => ["changing", "proposed"].includes(rules.jobOf(domain.id)?.kind ?? ""));
const card = useTemplateRef<HTMLElement>("card");

// While a change is on its way or on offer the card is only read, drawn as it is so nothing on it moves.
const enter = ({ target }: FocusEvent): void => {
  if (isAsked.value && target instanceof HTMLElement) target.blur();
  else rules.isTyping = true;
};
const leave = ({ relatedTarget }: FocusEvent): void => {
  if (!(relatedTarget instanceof Node) || !card.value?.contains(relatedTarget)) rules.isTyping = false;
};
onBeforeUnmount(() => (rules.isTyping = false));

// The new lines are read first, so the card scrolls to them.
watch(proposed, async (now) => {
  if (!now.length) return;
  await nextTick();
  card.value
    ?.querySelector("[data-proposed='true']")
    ?.scrollIntoView({ behavior: Motion.isReduced() ? "instant" : "smooth", block: "nearest" });
});
</script>

<template>
  <div
    v-if="isWritten"
    ref="card"
    class="card"
    :style="{ '--room': `${room.height}px` }"
    @click.stop
    @focusin="enter"
    @focusout="leave"
  >
    <RuleEditor
      :key="shape"
      v-model="lines"
      :agent="agent"
      autofocus
      class="editor"
      :data-asked="isAsked"
      :guess="guess"
      :parts="parts"
      :proposed="proposed"
      :takers="takers"
      @submit="rules.close()"
    >
      <template #head><span /></template>
    </RuleEditor>
  </div>
</template>

<style scoped>
.card {
  @apply absolute inset-x-6 top-58.5 z-1 mx-auto flex max-w-180 flex-col;
  max-height: calc(var(--room) - --spacing(95));
  transform-origin: 50% -30px;
  animation: card var(--duration-arrive) var(--ease-out) 120ms backwards;
}

@keyframes card {
  from {
    scale: 0.5;
    opacity: 0;
  }
}

.editor {
  @apply min-h-0 flex-1;
}

.editor[data-asked="true"] :deep(:is(.ink-rule, .ink-rules__head)) {
  @apply pointer-events-none;
}

.editor :deep(.ink-rule__text) {
  @apply text-lg leading-7;
}

.editor :deep(.ink-rules__label) {
  @apply ink-text-body-lg;
}

@media (prefers-reduced-motion: reduce) {
  .card {
    @apply animate-none;
  }
}
</style>
