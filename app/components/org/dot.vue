<script lang="ts" setup>
import { type Agent, Tooltip } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark/index.vue";
import type { Mark } from "~/utils/org/seat";

const { color, mark } = defineProps<{ color?: Agent.Color; mark: Mark }>();

const isDrawn = computed(() => mark === "failed" || Org.isLive(mark));
</script>

<template>
  <Tooltip :label="MARK_LABEL[mark]">
    <OrgMark v-if="isDrawn" :color="color" :mark="mark" />
    <span v-else class="dot" role="img" :aria-label="MARK_LABEL[mark]" />
  </Tooltip>
</template>

<style scoped>
.dot {
  @apply block size-2 flex-none rounded-full bg-ink;
}
</style>
