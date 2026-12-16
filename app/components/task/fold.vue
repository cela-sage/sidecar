<script lang="ts" setup>
import { ListRow } from "@cela/design";
import type { Part } from "~~/shared/utils/parts";

const { parts } = defineProps<{ parts: Part[] }>();
const emit = defineEmits<{ open: [] }>();
</script>

<template>
  <section class="fold" aria-label="The workstream" data-region="task-fold">
    <span class="label mono-meta">The workstream</span>
    <ListRow
      v-for="(part, i) in parts"
      :key="part.name"
      aria-expanded="false"
      class="part focusable"
      @click="emit('open')"
    >
      <span class="n mono-meta">{{ String(i + 1).padStart(2, "0") }}</span>
      <span class="name">{{ part.name }}</span>
      <span class="lead">{{ part.lead }}</span>
    </ListRow>
  </section>
</template>

<style scoped>
.fold {
  @apply flex flex-col gap-0.5;
}

.label {
  @apply pb-1 text-ink-tertiary;
}

.part {
  @apply -mx-2 w-auto gap-2.5 py-1.75 text-ink;
}

.n {
  @apply flex-none text-ink-tertiary normal-case;
}

.name {
  @apply w-20.5 flex-none ink-text-body font-medium;
}

.lead {
  @apply min-w-0 flex-1 truncate ink-text-body text-ink-secondary;
}
</style>
