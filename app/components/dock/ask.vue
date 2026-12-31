<script lang="ts" setup>
import type { Terminal } from "@xterm/xterm";
import { useElementSize } from "@vueuse/core";
import type { DockAsking } from "~/composables/dock";

const { asking, stage, term } = defineProps<{ asking: DockAsking; stage?: HTMLElement; term?: Terminal }>();
const emit = defineEmits<{ lift: [px: number] }>();

const root = useTemplateRef("root");
const field = useTemplateRef("field");
const cursor = useDockCursor({ stage: () => stage, term: () => term });
const { height } = useElementSize(root, undefined, { box: "border-box" });

const phase = computed(() => asking.phase.value);
const suggestion = computed(() => ("suggestion" in phase.value ? phase.value.suggestion : undefined));
const failure = computed(() => (phase.value.kind === "writing" ? phase.value.failure : undefined));
const top = computed(() => {
  const under = phase.value.kind === "noted" ? (cursor.value?.height ?? 0) : 0;
  return (cursor.value?.top ?? 0) + under;
});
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
    Enter: asking.submit,
    Escape: asking.close,
    Tab: () => undefined,
    "ctrl+c": asking.close,
    "ctrl+u": asking.close,
  };
  const run = keys[event.ctrlKey ? `ctrl+${event.key}` : event.key];
  if (!run) return;
  event.preventDefault();
  event.stopPropagation();
  void run();
};

// An answer can land while the user already writes somewhere else, and a key meant for there must not answer here.
const focus = (): void => {
  if (document.activeElement !== document.body && !stage?.contains(document.activeElement)) return;
  if (phase.value.kind === "writing") field.value?.focus();
  else term?.focus();
};

onMounted(focus);
watch(() => phase.value.kind, focus, { flush: "post" });
watchEffect(() => emit("lift", Math.max(0, top.value + height.value - (stage?.clientHeight ?? 0))));
onBeforeUnmount(() => {
  emit("lift", 0);
  if (stage?.contains(document.activeElement)) term?.focus();
});
</script>

<template>
  <div ref="root" class="ask" data-region="dock-ask" :data-kind="phase.kind" :style="place">
    <textarea
      v-if="phase.kind !== 'noted'"
      ref="field"
      aria-label="What you want, in plain words"
      autocapitalize="off"
      autocomplete="off"
      class="words"
      :readonly="phase.kind !== 'writing'"
      rows="1"
      spellcheck="false"
      :value="asking.text.value"
      @input="write"
      @keydown="press"
    />
    <p v-if="phase.kind === 'thinking'" class="state" role="status">
      <span class="dot" />
      <span>thinking, esc to stop</span>
    </p>
    <p v-else-if="failure" class="state" data-rating="danger" role="alert">✗ {{ failure }}</p>
    <template v-else-if="suggestion">
      <p class="state" :data-rating="suggestion.rating" role="status">
        <template v-if="suggestion.rating === 'safe'">Enter runs it</template>
        <template v-else>⚠ {{ suggestion.effect || "changes something" }}</template>
      </p>
      <template v-if="phase.kind === 'confirming'">
        <p class="command">{{ suggestion.command }}</p>
        <p class="state">Put it on your line? [y/N]</p>
      </template>
    </template>
  </div>
</template>

<style scoped>
.ask {
  @apply absolute flex flex-col bg-surface text-(length:--size) leading-(--row) text-ink;
  clip-path: polygon(var(--column) 0, 100% 0, 100% 100%, 0 100%, 0 var(--row), var(--column) var(--row));
}

.ask[data-kind="noted"] {
  clip-path: none;
}

.words {
  @apply field-sizing-content w-full resize-none bg-transparent p-0 break-all whitespace-pre-wrap outline-none;
  text-indent: var(--column);
}

.state {
  @apply m-0 flex items-center gap-2 text-ink-secondary;
}

.state[data-rating="danger"] {
  @apply text-danger;
}

.dot {
  @apply size-1.5 flex-none ink-breathe rounded-full bg-agent-violet;
}

.command {
  @apply m-0 break-all whitespace-pre-wrap;
}
</style>
