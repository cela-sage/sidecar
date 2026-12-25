<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
import type { FramePending } from "~/types/frame";

const { edit, failure } = defineProps<{ edit: FramePending; failure?: string }>();
const emit = defineEmits<{ accept: []; revert: [] }>();
</script>

<template>
  <div class="settle" data-region="inline-panel" :style="{ left: `${edit.left}px`, top: `${edit.top}px` }">
    <Tooltip label="Keep the new text">
      <Button size="sm" variant="primary" @click="emit('accept')">Accept</Button>
    </Tooltip>
    <Tooltip label="Restore the old text">
      <Button size="sm" variant="ghost" @click="emit('revert')">Revert</Button>
    </Tooltip>
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.settle {
  @apply absolute z-28 inline-flex translate-x-2 -translate-y-1/2 items-center gap-1 rounded-full bg-surface-raised p-1 shadow-float [--ink-fill:var(--surface)];
}

/* The pill holds only its two presses, so a failed one hangs under it on the same raised surface. */
.failed {
  @apply absolute top-full left-0 mt-1 w-72 rounded-md bg-surface-raised px-2.5 py-1.5 shadow-float;
}
</style>
