<script lang="ts" setup>
import { Chip } from "@cela/design";

defineProps<{ chips: string[]; greeting: string }>();
defineEmits<{ fill: [chip: string] }>();
</script>

<template>
  <div class="greet">
    <span class="greeting">{{ greeting }}</span>
    <span class="about-it">
      It sees this project only, routes its tasks to their Domain Lead, drafts, and does anything on the board you
      could. An @ points it at anyone in the tree.
    </span>
  </div>
  <div v-if="chips.length" class="chips" role="group" aria-label="Fill the prompt">
    <Chip v-for="chip in chips" :key="chip" icon="cornerDownRight" @click="$emit('fill', chip)">{{ chip }}</Chip>
  </div>
</template>

<style scoped>
.greet {
  @apply flex flex-col gap-1.5 pt-1;
}

.greeting {
  @apply ink-text-body-strong text-pretty;
}

.about-it {
  @apply ink-text-caption text-pretty text-ink-secondary;
}

.chips {
  @apply flex flex-wrap gap-1.5;
}
</style>
