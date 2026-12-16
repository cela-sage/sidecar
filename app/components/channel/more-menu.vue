<script lang="ts">
import { MenuItem, MenuList } from "@cela/design";
import { useEventListener } from "@vueuse/core";

export interface MoreItem {
  key: "id" | "link" | "open" | "read";
  kbd?: string;
  label: string;
}
</script>

<script lang="ts" setup>
const { items } = defineProps<{ items: MoreItem[] }>();
const emit = defineEmits<{ pick: [key: MoreItem["key"]] }>();

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== "l") return;
  event.preventDefault();
  emit("pick", "link");
});
</script>

<template>
  <MenuList data-region="channel-more" label="More actions">
    <MenuItem v-for="one in items" :key="one.key" :data-item="one.key" :kbd="one.kbd" @click="emit('pick', one.key)">
      {{ one.label }}
    </MenuItem>
  </MenuList>
</template>
