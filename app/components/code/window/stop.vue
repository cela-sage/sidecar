<script lang="ts" setup>
import { ErrorLine, IconButton } from "@cela/design";

const { act, ask } = $code();

const said = computed(() => act.stopped?.steps.find((one) => one.mark === "bad")?.refusal?.trim());
const words = computed(() => (ask.isOpen ? undefined : (act.failure ?? act.stopped?.intro ?? act.stopped?.title)));
</script>

<template>
  <div v-if="words" class="stop">
    <div class="top">
      <ErrorLine class="words" :text="words" />
      <IconButton class="shut" icon="x" label="Close" size="sm" @click="act.close()" />
    </div>
    <pre v-if="said && !act.failure" class="said">{{ said }}</pre>
  </div>
</template>

<style scoped>
.stop {
  @apply flex flex-none flex-col gap-2;
}

.top {
  @apply flex items-start gap-1;
}

.words {
  @apply min-w-0 flex-1;
}

.shut {
  @apply -my-1 flex-none;
}

.said {
  @apply m-0 max-h-28 scrollbar-thin overflow-auto rounded-lg bg-surface-raised px-3 py-2 ink-text-meta whitespace-pre-wrap text-ink-secondary;
}
</style>
