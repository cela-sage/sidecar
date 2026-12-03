<script lang="ts" setup>
import { Tooltip } from "@cela/design";

const { path } = defineProps<{ path: string }>();

const links = useLinks();
</script>

<template>
  <Tooltip label="Open in Files">
    <a class="media-ref" :href="path" @click.prevent="links.open(path)"><slot /></a>
  </Tooltip>
</template>

<style scoped>
.media-ref {
  @apply font-mono ink-text-caption font-medium text-ink underline decoration-line-strong underline-offset-3;
}
</style>
