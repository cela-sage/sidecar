<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { NoteItem } from "~/utils/channel/event";

const { item } = defineProps<{ item: NoteItem }>();
</script>

<template>
  <p class="note">
    <Tooltip :label="item.tip ?? ''" :open="item.tip ? undefined : false">
      <span>{{ item.text }}</span>
    </Tooltip>
  </p>
</template>

<style scoped>
.note {
  @apply m-0 self-center py-1 text-center ink-text-small text-pretty text-ink-tertiary;
}
</style>
