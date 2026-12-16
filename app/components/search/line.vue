<script lang="ts" setup>
import { StateMark } from "@cela/design";
import type { SearchSegment } from "~~/shared/types/search";
import { Verdict } from "~/utils/verdict";

const { segments } = defineProps<{ segments: SearchSegment[] }>();

const parts = computed(() => Verdict.partsOf(segments));
</script>

<template>
  <template v-for="(one, at) in parts" :key="at">
    <StateMark
      v-if="'verdict' in one"
      class="verdict"
      :label="one.verdict === 'yes' ? 'Yes' : 'No'"
      :state="one.verdict === 'yes' ? 'done' : 'error'"
    />
    <span v-else :data-hit="!!one.hit">{{ one.text }}</span>
  </template>
</template>

<style scoped>
.verdict {
  @apply mx-0.5 inline-flex align-middle;
}

[data-hit="true"] {
  @apply font-medium text-ink;
}
</style>
