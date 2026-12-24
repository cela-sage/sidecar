<script lang="ts" setup>
import { Chip } from "@cela/design";
import type { FirstStatus } from "~/types/door";

const { status } = defineProps<{ status: FirstStatus }>();
const emit = defineEmits<{ fill: [chip: string] }>();

const flow = $projectFlow();

const rows = computed(() =>
  status.domains.map(({ lead, state, title }) => ({
    text: state === "failed" ? `${lead} leads it, not started yet` : `${lead} leads it, online`,
    title,
  })),
);
const late = computed(() => status.domains.filter(({ state }) => state === "failed").map(({ lead }) => lead));
const names = computed(() => new Intl.ListFormat("en").format(late.value));
const waits = computed(() =>
  late.value.length
    ? `${names.value} ${late.value.length > 1 ? "have" : "has"} not started yet.`
    : "Nothing waits on you.",
);
const chips = computed(() => [
  late.value.length ? `Start ${names.value}` : `Tell ${status.domains[0]?.lead ?? "the first lead"} what comes first`,
  "What did you read in my folders?",
]);
</script>

<template>
  <section class="status" aria-label="First status">
    <span class="eyebrow mono-meta">first status · {{ status.project }}</span>
    <p class="said">{{ status.project }} is set up. {{ status.summary }} {{ waits }}</p>
    <div class="rows">
      <div v-for="row in rows" :key="row.title" class="row">
        <span class="name">{{ row.title }}</span>
        <span class="text">{{ row.text }}</span>
      </div>
    </div>
    <div class="chips" role="group" aria-label="Fill the prompt">
      <Chip v-for="chip in chips" :key="chip" icon="cornerDownRight" @click="emit('fill', chip)">{{ chip }}</Chip>
      <Chip icon="plus" @click="flow.openNew()">Add another project</Chip>
    </div>
  </section>
</template>

<style scoped>
.status {
  @apply flex flex-col gap-3 pt-1;
}

.eyebrow {
  @apply text-ink-tertiary;
}

.said {
  @apply m-0 ink-text-body text-ink;
}

.rows {
  @apply flex flex-col overflow-hidden rounded-xl border border-line;
}

.row {
  @apply flex min-h-9.5 items-center gap-2 border-t border-line px-2.5 py-1.5 first:border-t-0;
}

.name {
  @apply flex-none ink-text-caption-strong text-ink;
}

.text {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.chips {
  @apply flex flex-wrap gap-1.5;
}
</style>
