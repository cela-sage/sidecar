<script lang="ts" setup>
import type { Helper } from "~~/shared/types/helper";

const { helper } = defineProps<{ helper: Helper }>();

const sidecar = $sidecar();
const channel = $channel();
</script>

<template>
  <HelperCard
    class="helper"
    :helper="helper"
    :room="Tasks.saidOf(sidecar.catalogue, helper.room)"
    @open="channel.land({ slug: helper.room, thread: helper.id })"
  />
</template>

<style scoped>
.helper {
  @apply max-w-110 [--helper-press:var(--surface)];
}
</style>
