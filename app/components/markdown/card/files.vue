<script lang="ts" setup>
import { FileList } from "@cela/design";
import { InkRows } from "~/utils/markdown";

const { text, title } = defineProps<{ text: string; title?: string }>();

const links = useLinks();
const files = computed(() => InkRows.files(text));
const isCounted = computed(() => files.value.some((file) => file.additions || file.deletions));
</script>

<template>
  <FileList class="block" :data-counted="isCounted" :files="files" :title="title" @select="links.open" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}

.block[data-counted="false"] :deep(.ink-files__head .ink-files__stats) {
  @apply hidden;
}
</style>
