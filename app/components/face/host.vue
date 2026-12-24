<script lang="ts" setup>
const { face } = defineProps<{ face?: Face }>();

const EDITABLE = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";

const chrome = useChrome();
const task = $task();
const ticket = $ticket();
const stage = $face();
const isCovered = computed(() => !!task.slug || !!ticket.project);
const shown = computed(() => !isCovered.value && (face ? chrome.view.current.value === face : !stage.isFolded));
const isUp = computed(() => (face ? chrome.view.last.value === face : shown.value));
const root = useTemplateRef<HTMLElement>("root");
provide(FACE_SHOWN, shown);
provide(FACE_ROOT, root);

// A face that opens takes focus unless the user is typing, so its keys work at once and the composer keeps its caret.
watch(
  shown,
  (on) => {
    if (!on || !face || document.activeElement?.closest(EDITABLE)) return;
    root.value?.focus({ preventScroll: true });
  },
  { flush: "post" },
);
</script>

<template>
  <div v-show="isUp" ref="root" class="face" :data-face="face" tabindex="-1">
    <slot />
  </div>
</template>

<style scoped>
/* Kept mounted once opened, so coming back fades in what was there instead of reading it all again. */
.face {
  @apply h-full min-h-0 settle outline-none;
}
</style>
