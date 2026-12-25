<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { DockTab } from "~~/shared/types/dock";

const { lines, tab } = defineProps<{ lines: string[]; tab: DockTab }>();

const { draft } = $composer();

const send = (): void => draft.attach({ label: `${tab.title} failed`, text: lines.join("\n") });
</script>

<template>
  <section class="failure" data-region="run-failure" :aria-label="`Where ${tab.title} failed`">
    <pre class="lines">{{ lines.join("\n") }}</pre>
    <Tooltip label="Adds these lines to the prompt">
      <Button class="send" size="sm" variant="secondary" @click="send">Send to Claude</Button>
    </Tooltip>
  </section>
</template>

<style scoped>
.failure {
  @apply relative mx-2 mt-2 max-h-2/5 flex-none overflow-auto rounded-lg bg-surface-raised px-2 py-1;
}

.lines {
  @apply m-0 pr-32 ink-text-meta whitespace-pre text-ink;
}

.send {
  @apply absolute top-1.5 right-2;
}
</style>
