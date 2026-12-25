<script lang="ts" setup>
import type { Helper } from "~~/shared/types/helper";

const { helper } = defineProps<{ helper: Helper }>();

const sc = useSidecar();
const channel = $channel();
</script>

<template>
  <HelperCard
    class="helper"
    :helper="helper"
    :room="Tasks.saidOf(sc.catalogue.value, helper.room)"
    @open="channel.land({ slug: helper.room, thread: helper.id })"
  />
</template>

<style scoped>
.helper {
  @apply max-w-110 [--helper-press:var(--surface)];
}
</style>
