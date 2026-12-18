<script lang="ts" setup>
import type { CanvasArtboard } from "~~/shared/types/canvas";

const {
  edition = 0,
  file,
  frame,
  isActive,
  isShown,
  slug,
  zoom,
} = defineProps<{
  edition?: number;
  file: string;
  frame: CanvasArtboard;
  isActive: boolean;
  isShown: boolean;
  slug: string;
  zoom: number;
}>();

const emit = defineEmits<{
  activate: [];
  focus: [];
  grab: [event: PointerEvent];
  resize: [event: PointerEvent];
}>();

const title = computed(() => frame.title || file.replace(/\.html?$/, ""));
const src = computed(() => `/api/artifacts/${encodeURIComponent(slug)}/canvas/${encodeURIComponent(file)}`);
const box = computed(() => ({
  height: `${frame.h}px`,
  left: `${frame.x}px`,
  top: `${frame.y}px`,
  width: `${frame.w}px`,
}));
const steady = computed(() => ({ scale: `${1 / zoom}` }));
</script>

<template>
  <section class="artboard" :aria-label="title" :data-active="isActive" :style="box">
    <button
      class="name"
      :style="steady"
      type="button"
      @dblclick="emit('focus')"
      @pointerdown.stop="emit('grab', $event)"
    >
      {{ title }}
    </button>
    <iframe
      v-if="isShown"
      :key="edition"
      class="page"
      loading="lazy"
      sandbox="allow-scripts allow-forms"
      :src="src"
      :title="title"
    />
    <div v-if="!isActive" class="cover" @dblclick="emit('activate')" @pointerdown.stop="emit('grab', $event)" />
    <span class="grip" :style="steady" @pointerdown.stop="emit('resize', $event)" />
  </section>
</template>

<style scoped>
.artboard {
  @apply absolute rounded-md bg-surface outline-2 outline-offset-2 outline-transparent;
}

.artboard[data-active="true"] {
  @apply outline-focus-ring;
}

.name {
  @apply absolute bottom-full left-0 mb-1 max-w-80 origin-bottom-left cursor-grab truncate border-0 bg-transparent p-0 ink-text-caption text-ink-secondary;
}

.page {
  @apply block size-full rounded-md border-0;
}

.cover {
  @apply absolute inset-0 cursor-grab;
}

.grip {
  @apply absolute right-0 bottom-0 size-3 origin-bottom-right cursor-nwse-resize rounded-xs bg-line-strong;
}
</style>
