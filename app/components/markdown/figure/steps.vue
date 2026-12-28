<script lang="ts" setup>
import { Steps } from "@cela/design";
import { Figures } from "~~/shared/utils/figure";

const { now, text } = defineProps<{ now?: string; text: string }>();

const steps = computed(() => Figures.itemsOf(text) ?? []);
const current = computed(() => (now ? steps.value.indexOf(now) : steps.value.length));
</script>

<template>
  <div class="part"><Steps class="steps" :current="current" :steps="steps" /></div>
</template>

<style scoped>
.part {
  @apply max-w-full py-1;
}

.part .steps {
  @apply flex-wrap;
}
</style>
