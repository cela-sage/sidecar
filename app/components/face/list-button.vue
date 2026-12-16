<script lang="ts" setup>
import { Badge, IconButton, Tooltip } from "@cela/design";

const list = useFaceList();
const button = useTemplateRef<HTMLElement>("button");
watch(button, (one) => list?.hold(one ?? undefined));
</script>

<template>
  <span v-if="list?.isFolded" ref="button" class="list-button" :data-fold="list.region">
    <Badge v-if="list.count" class="count">{{ list.count }}</Badge>
    <Tooltip :label="list.label" side="bottom">
      <IconButton
        :aria-expanded="list.isOpen"
        :icon="list.icon"
        :label="`${list.isOpen ? 'Hide' : 'Show'} the ${list.label.toLowerCase()} list`"
        :pressed="list.isOpen"
        size="sm"
        @click="list.toggle()"
      />
    </Tooltip>
  </span>
</template>

<style scoped>
.list-button {
  @apply ml-auto inline-flex flex-none items-center gap-1;
}

.count {
  @apply px-1 tabular-nums;
}
</style>
