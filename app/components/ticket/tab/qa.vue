<script lang="ts" setup>
import { Workstreams } from "~~/shared/utils/workstream/name";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const report = computed(() => sc.catalogue.value.find((one) => one.slug === Workstreams.qaOf(slug)));
</script>

<template>
  <ArtifactFrame v-if="report" class="qa" :slug="report.slug" />
  <p v-else class="state none">QA writes the report with its receipts when it verifies the ticket.</p>
</template>

<style scoped>
.qa {
  @apply mx-auto w-full max-w-190;
}

.state {
  @apply state-line text-center;
}

.none {
  @apply p-8;
}
</style>
