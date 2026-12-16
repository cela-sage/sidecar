<script lang="ts" setup>
import { StateMark } from "@cela/design";
import type { SearchSegment } from "~~/shared/types/search";
import { Verdict } from "~/utils/verdict";

const { segments } = defineProps<{ segments: SearchSegment[] }>();

const line = computed(() => Verdict.lineOf(segments));
</script>

<template>
  <StateMark
    v-if="line.verdict"
    class="verdict"
    :label="line.verdict === 'yes' ? 'Yes' : 'No'"
    :state="line.verdict === 'yes' ? 'done' : 'error'"
  />
  <span v-for="(one, at) in line.segments" :key="at" :data-hit="!!one.hit">{{ one.text }}</span>
</template>

<style scoped>
.verdict {
  @apply mr-1 inline-flex align-middle;
}

[data-hit="true"] {
  @apply font-medium text-ink;
}
</style>
