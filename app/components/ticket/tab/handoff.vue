<script lang="ts" setup>
import { Workstreams } from "~~/shared/utils/workstream/name";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const handoff = computed(() => sc.catalogue.value.find((one) => one.slug === Workstreams.handoffOf(slug)));
</script>

<template>
  <ArtifactFrame v-if="handoff" class="handoff" :slug="handoff.slug" />
  <p v-else class="state none">The lead writes the handoff when the work is done.</p>
</template>

<style scoped>
.handoff {
  @apply mx-auto w-full max-w-190;
}

.state {
  @apply state-line text-center;
}

.none {
  @apply p-8;
}
</style>
