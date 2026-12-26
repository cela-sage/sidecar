<script lang="ts" setup>
import type { Helper } from "~~/shared/types/helper";

const { helper } = defineProps<{ helper: Helper }>();

const channel = $channel();
</script>

<template>
  <HelperCard class="helper" :helper="helper" @open="channel.land({ slug: helper.room, thread: helper.id })" />
</template>

<style scoped>
.helper {
  @apply max-w-110 [--helper-press:var(--chat-ground,var(--surface))];
}
</style>
