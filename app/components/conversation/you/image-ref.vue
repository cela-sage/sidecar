<script lang="ts" setup>
import { Tag, Tooltip } from "@cela/design";

const { number, path } = defineProps<{ number: number; path?: string }>();

const links = useLinks();

const open = (): void => {
  if (path) void links.open(path);
};
</script>

<template>
  <Tooltip label="Open in Files" :open="path ? undefined : false">
    <Tag v-if="path" :file="path" kind="file" @click="open">Image {{ number }}</Tag>
    <span v-else>Image {{ number }}</span>
  </Tooltip>
</template>
