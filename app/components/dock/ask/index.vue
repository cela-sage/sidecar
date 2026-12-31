<script lang="ts" setup>
import type { Terminal } from "@xterm/xterm";
import { useElementSize } from "@vueuse/core";
import { type DockAsking, DockKey } from "~/composables/dock";

const { asking, stage, term } = defineProps<{ asking: DockAsking; stage?: HTMLElement; term?: Terminal }>();
const emit = defineEmits<{ lift: [px: number] }>();

const root = useTemplateRef("root");
const field = useTemplateRef("field");
const cursor = useDockCursor({ stage: () => stage, term: () => term });
const { height } = useElementSize(root, undefined, { box: "border-box" });

const phase = computed(() => asking.phase.value);
const hasCard = computed(() => phase.value.kind !== "writing" || !!phase.value.failure);
const top = computed(() => cursor.value?.top ?? 0);
const place = computed(() => ({
  "--column": `${cursor.value?.column ?? 0}px`,
  "--row": `${cursor.value?.height ?? 0}px`,
  "--size": `${term?.options.fontSize ?? 0}px`,
  left: `${cursor.value?.left ?? 0}px`,
  top: `${top.value}px`,
  width: `${cursor.value?.width ?? 0}px`,
}));

const write = (event: Event): void => {
  if (event.target instanceof HTMLTextAreaElement) asking.edit(event.target.value);
};

const press = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  const keys: Record<string, () => unknown> = {
    ArrowDown: () => asking.recall(1),
    ArrowUp: () => asking.recall(-1),
    Enter: () => event.repeat || asking.take(DockKey.enter),
    Escape: () => asking.take(DockKey.escape),
    Tab: () => asking.take(DockKey.tab),
    "ctrl+c": () => asking.take(DockKey.interrupt),
    "ctrl+u": () => asking.take(DockKey.killLine),
  };
  const run = keys[event.ctrlKey ? `ctrl+${event.key}` : event.key];
  if (!run) return;
  event.preventDefault();
  event.stopPropagation();
  run();
};

// The user can already write somewhere else when this opens, and a key meant for there must not answer here.
const focus = (): void => {
  if (document.activeElement === document.body || stage?.contains(document.activeElement)) field.value?.focus();
};

onMounted(focus);
watchEffect(() => emit("lift", Math.max(0, top.value + height.value - (stage?.clientHeight ?? 0))));
onBeforeUnmount(() => {
  emit("lift", 0);
  if (stage?.contains(document.activeElement)) term?.focus();
});
</script>

<template>
  <div ref="root" class="ask" data-region="dock-ask" :data-kind="phase.kind" :style="place">
    <textarea
      ref="field"
      aria-label="What you want, in plain words"
      autocapitalize="off"
      autocomplete="off"
      class="words"
      :readonly="phase.kind === 'thinking'"
      rows="1"
      spellcheck="false"
      :value="asking.text.value"
      @input="write"
      @keydown="press"
    />
    <DockAskCard
      v-if="hasCard"
      class="card"
      :phase="phase"
      @accept="asking.accept"
      @change="asking.change"
      @retry="asking.take(DockKey.enter)"
    />
  </div>
</template>

<style scoped>
.ask {
  @apply absolute flex flex-col bg-surface text-(length:--size) leading-(--row) text-ink;
  clip-path: polygon(var(--column) 0, 100% 0, 100% 100%, 0 100%, 0 var(--row), var(--column) var(--row));
}

.words {
  @apply field-sizing-content w-full resize-none bg-transparent p-0 break-all whitespace-pre-wrap outline-none;
  text-indent: var(--column);
}

.card {
  @apply mt-2 flex-none;
}
</style>
