<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark/index.vue";
import type { Mark } from "~/utils/org/seat";

const { mark } = defineProps<{ mark: Mark }>();
</script>

<template>
  <Tooltip :label="MARK_LABEL[mark]">
    <OrgMark v-if="mark === 'failed'" :mark="mark" />
    <span v-else class="dot" role="img" :aria-label="MARK_LABEL[mark]" />
  </Tooltip>
</template>

<style scoped>
.dot {
  @apply block size-2 flex-none rounded-full bg-ink;
}
</style>
