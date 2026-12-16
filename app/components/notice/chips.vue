<script lang="ts" setup>
import { Tag } from "@cela/design";
import type { Attachment } from "~/utils/attachments";
import { FileKind } from "~~/shared/utils/file-kind";

defineProps<{ files: Attachment[] }>();
const emit = defineEmits<{ remove: [path: string] }>();
const overlay = $previewOverlay();

// A pasted picture opens in the preview, as a picture in the conversation does, and any other file has nothing there to show.
const open = (one: Attachment): void => {
  if (!one.preview) return;
  const kind = FileKind.extensionOf(one.path) === "svg" ? "svg" : "picture";
  overlay.open({ kind, path: one.path, src: one.preview, title: one.name });
};
</script>

<template>
  <span class="chips" aria-label="Attached">
    <Tag
      v-for="one in files"
      :key="one.path"
      kind="file"
      removable
      :remove-label="`Remove ${one.name}`"
      @click="open(one)"
      @remove="emit('remove', one.path)"
      >{{ one.name }}</Tag
    >
  </span>
</template>

<style scoped>
.chips {
  @apply flex min-w-0 flex-wrap items-center gap-1;
}
</style>
