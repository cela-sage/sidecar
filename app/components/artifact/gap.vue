<script lang="ts" setup>
import { Button } from "@cela/design";
import type { DiffGap } from "~~/shared/types/version";

/** `why` is set once the read answered that there is nothing to show. */
const { turn, why } = defineProps<{ turn?: number; why?: DiffGap }>();
const emit = defineEmits<{ latest: [] }>();

const WHY: Record<DiffGap, string> = {
  "missing-content": "no version of this file was stored for this turn",
  skipped: "this file is not versioned — it was over the size budget",
  "store-failed": "the version store could not be read",
  "unknown-baseline": "what stood before this file was first touched could not be reconstructed",
  "unresolved-target": "there is no version of this file at the point being asked for",
};
</script>

<template>
  <div class="gap" data-region="version-gap">
    <template v-if="why">
      <p class="state">This version could not be read back. {{ WHY[why] }}.</p>
      <Button size="sm" @click="emit('latest')">Back to latest</Button>
    </template>
    <p v-else class="state">Reading turn {{ turn }}…</p>
  </div>
</template>

<style scoped>
.gap {
  @apply mx-auto flex w-full max-w-(--page-w) flex-col items-center gap-3 px-7 py-10;
}

.state {
  @apply m-0 text-center ink-text-small text-ink-secondary;
}
</style>
