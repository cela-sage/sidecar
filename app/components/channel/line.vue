<script lang="ts" setup>
import { StatusLine } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { SystemItem } from "~/utils/channel-view";

const { item } = defineProps<{ item: SystemItem }>();

const agent = computed(() => (item.who[0] ? agentOf(item.who[0]) : undefined));
const meta = computed(() => (item.meta ? `, ${item.meta.replace(/^·\s*/, "")}` : ""));
</script>

<template>
  <StatusLine class="line" :agent="agent" quiet :time="When.stamp(item.at)">
    <span class="what">{{ item.text }}</span
    >{{ meta }}
  </StatusLine>
</template>

<style scoped>
.line {
  @apply px-2.5 py-1;
}

.what {
  @apply text-ink-secondary;
}
</style>
