<script lang="ts" setup>
import type { Helper } from "~~/shared/types/helper";

const { helper } = defineProps<{ helper: Helper }>();

const talk = useTalk({ key: computed(() => HelperJob.keyOf(helper)) });
const line = computed(() => {
  if (talk.isTyping.value) return talk.line.value;
  return helper.runs ? Activity.ofOrder(helper.runs) : "On it";
});
</script>

<template>
  <span class="line" role="status">{{ line }}</span>
</template>

<style scoped>
.line {
  @apply ink-breathe truncate;
}
</style>
