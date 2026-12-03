<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { RuleReceipt } from "~~/shared/types/project-proposal";

const { receipts, text } = defineProps<{ receipts: RuleReceipt[]; text: string }>();
const emit = defineEmits<{ edit: [] }>();

const links = useLinks();

const lines = computed(() => {
  const byLine = new Map(receipts.map((one) => [one.at, one]));
  return text.split("\n").map((body, at) => ({ at, body, isHeading: body.startsWith("#"), receipt: byLine.get(at) }));
});

const chipOf = ({ path, line }: RuleReceipt): string => `${path.split("/").slice(-2).join("/")}:${line}`;
</script>

<template>
  <div
    class="receipts"
    role="button"
    tabindex="0"
    aria-label="Edit the rule"
    @click="emit('edit')"
    @keydown.enter="emit('edit')"
  >
    <div v-for="line in lines" :key="line.at" class="line" :data-heading="line.isHeading">
      <span class="body">{{ line.body }}</span>
      <Tooltip v-if="line.receipt" class="chip-tip" label="Open it in Files">
        <button
          class="chip plain-button focusable"
          type="button"
          @click.stop="line.receipt && links.open(line.receipt.path)"
        >
          {{ chipOf(line.receipt) }}
        </button>
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.receipts {
  @apply min-h-0 flex-1 cursor-text overflow-y-auto px-4.5 py-3.5 ink-text-meta font-mono leading-relaxed;
}

.line {
  @apply relative min-h-5.5 pr-24 whitespace-pre-wrap;
}

.line[data-heading="true"] {
  @apply font-medium;
}

.chip-tip {
  @apply absolute top-0.5 right-0;
}

.chip {
  @apply inline-flex h-4.5 items-center rounded-sm border-0 bg-surface-raised px-1.5 ink-text-meta font-medium whitespace-nowrap text-ink-secondary;
}
</style>
