<script lang="ts" setup>
import type { Helper } from "~~/shared/types/helper";

const { at, helper } = defineProps<{ at?: number; helper: Helper }>();

const channel = $channel();
</script>

<template>
  <HelperCard class="helper" :at="at" :helper="helper" @open="channel.land({ slug: helper.room, thread: helper.id })" />
</template>

<style scoped>
.helper {
  @apply [--helper-press:var(--chat-ground,var(--surface))];
}
</style>
