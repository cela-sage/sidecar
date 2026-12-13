<script lang="ts" setup>
import { FileList } from "@cela/design";
import { InkRows } from "~/utils/markdown";

const { title } = defineProps<{ text: string; title?: string }>();

const links = useLinks();
</script>

<template>
  <FileList class="block" :files="InkRows.files(text)" :title="title" @select="links.open" />
</template>

<style scoped>
.block {
  @apply mb-[1lh];
}
</style>
