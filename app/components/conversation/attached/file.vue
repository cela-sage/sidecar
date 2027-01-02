<script lang="ts" setup>
import { FileIcon } from "@cela/design";

const { path } = defineProps<{ path: string }>();

const links = useLinks();
const folder = computed(() => homePath(path.slice(0, Math.max(path.lastIndexOf("/"), 1))));
</script>

<template>
  <ConversationAttachedRow is-small :tip="folder" :title="basename(path)" @open="links.open(path)">
    <FileIcon :name="path" />
  </ConversationAttachedRow>
</template>
