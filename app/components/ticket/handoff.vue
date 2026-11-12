<script lang="ts" setup>
import { Workstreams } from "~~/shared/utils/workstream";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const handoff = computed(() => sc.catalogue.value.find((one) => one.slug === Workstreams.handoffOf(slug)));
</script>

<template>
  <ArtifactFrame v-if="handoff" class="handoff" :slug="handoff.slug" />
  <UiStateMessage v-else align="center" class="none">
    The lead writes the handoff when the work is done.
  </UiStateMessage>
</template>

<style scoped>
.handoff {
  @apply mx-auto w-full max-w-190;
}

.none {
  @apply p-8;
}
</style>
