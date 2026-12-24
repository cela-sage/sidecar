<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { clamp } from "es-toolkit";
import type { PromptRemarking } from "~/stores/composer/prompt";

const { remarking } = defineProps<{ remarking: PromptRemarking }>();

const BOX_W = 340;
const ROOM_BELOW = 180;
const GAP = 8;
const EDGE = 12;

const prompt = $prompt();
const talker = useTalker(() => prompt.key);
const root = useTemplateRef<HTMLElement>("root");
const field = useTemplateRef<HTMLTextAreaElement>("field");
const note = ref(remarking.remark.note);

// Below the passage so it stays readable, and above whatever leaves no room under it, such as a chip in the composer.
const place = computed(() => {
  const { at } = remarking;
  if (!at) return undefined;
  const left = `${clamp(at.left, EDGE, window.innerWidth - BOX_W - EDGE)}px`;
  if (window.innerHeight - at.bottom > ROOM_BELOW) return { left, top: `${at.bottom + GAP}px` };
  return { bottom: `${window.innerHeight - at.top + GAP}px`, left };
});

const keep = (): void => {
  prompt.keepRemark(note.value);
};

const onKey = (event: KeyboardEvent): void => {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    prompt.dropRemark();
    return;
  }
  if (event.key !== "Enter" || event.shiftKey || event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  keep();
};

onClickOutside(root, prompt.dropRemark);
onMounted(() => {
  field.value?.focus({ preventScroll: true });
  if (!remarking.at) root.value?.scrollIntoView({ block: "nearest" });
});
</script>

<template>
  <div ref="root" class="box" data-region="note-box" :data-floating="!!remarking.at" :style="place">
    <blockquote class="passage">{{ remarking.remark.quote }}</blockquote>
    <div class="row">
      <textarea
        ref="field"
        v-model="note"
        :aria-label="`Note for ${talker.name}`"
        class="field"
        :placeholder="`Note for ${talker.name}`"
        rows="1"
        @keydown="onKey"
      />
      <Tooltip kbd="↵" label="Keep the note">
        <IconButton icon="arrowUp" label="Keep the note" size="sm" @click="keep" />
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.box {
  @apply pointer-events-auto box-border flex w-85 max-w-full flex-col gap-2 rounded-lg border border-line bg-surface-raised p-2.5 font-sans text-ink [--ink-fill:var(--surface)];
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.box[data-floating="true"] {
  @apply fixed z-35 shadow-float;
}

.box[data-floating="false"] {
  @apply my-1 scroll-mb-4;
}

.passage {
  @apply quote line-clamp-2 bg-transparent py-0.5 ink-text-small whitespace-pre-line select-none;
}

.row {
  @apply flex items-end gap-1.5;
}

.field {
  @apply m-0 box-border [field-sizing:content] max-h-26 min-h-8 w-full flex-1 resize-none rounded-md border-0 bg-surface px-2.5 py-1.5 ink-text-small text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring;
}
</style>
