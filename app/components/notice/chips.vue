<script lang="ts" setup>
import { Paperclip } from "@lucide/vue";
import type { Attachment } from "~/utils/attachments";

defineProps<{ files: Attachment[] }>();
const emit = defineEmits<{ remove: [path: string] }>();
</script>

<template>
  <span class="chips" aria-label="Attached">
    <button
      v-for="one in files"
      :key="one.path"
      class="chip plain-button focusable"
      :aria-label="`Remove ${one.name}`"
      :data-tip="`${one.name} · click to take it off`"
      type="button"
      @click="emit('remove', one.path)"
    >
      <img v-if="one.preview" class="thumb" :src="one.preview" alt="" />
      <UiIcon v-else :icon="Paperclip" size="xs" />
    </button>
  </span>
</template>

<style scoped>
.chips {
  @apply flex flex-none items-center gap-1;
}

.chip {
  @apply inline-flex size-5 items-center justify-center overflow-hidden rounded-md border border-line bg-surface-raised p-0 text-ink-secondary hover:border-line-strong;
}

.thumb {
  @apply size-full object-cover;
}
</style>
