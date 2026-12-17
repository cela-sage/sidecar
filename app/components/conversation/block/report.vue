<script lang="ts" setup>
import { Trace } from "@cela/design";

const { label, report } = defineProps<{ label: string; report: string }>();

const isOpen = ref(false);
const lead = computed(() => report.split("\n")[0]?.trim() ?? "");
</script>

<template>
  <Trace v-model:open="isOpen" :lead="label" :summary="lead">
    <MarkdownMessage v-if="isOpen" class="body" :value="report" />
  </Trace>
</template>

<style scoped>
.body {
  @apply max-h-80 overflow-auto;
}
</style>
