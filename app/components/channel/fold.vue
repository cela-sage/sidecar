<script lang="ts" setup>
import { Trace } from "@cela/design";
import type { FoldItem } from "~/utils/channel-view";

const { item } = defineProps<{ item: FoldItem }>();

const isOpen = ref(false);
const span = computed(() => {
  const from = When.stamp(item.at);
  const to = When.stamp(item.until);
  return from === to ? from : `${from}–${to}`;
});
</script>

<template>
  <Trace v-model:open="isOpen" class="fold" :summary="item.text" :time="span">
    <ChannelLine v-for="one in item.lines" :key="one.id" :item="one" />
  </Trace>
</template>

<style scoped>
.fold {
  @apply px-2.5 py-1;
}
</style>
