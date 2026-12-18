<script lang="ts" setup>
import { Icon, Tooltip, type IconName } from "@cela/design";
import type { WebPage } from "~~/lib/web/page/protocol";
import type { ArtifactFormat, ArtifactMeta } from "~~/shared/types/artifact";
import { FileKind } from "~~/shared/utils/file";

const { meta, page } = defineProps<{
  meta: ArtifactMeta;
  /** The page on screen when this is the open entry, whose own icon wins for its site. */
  page?: WebPage;
}>();

const MEDIA: Partial<Record<FileKind, { icon: IconName; tip: string }>> = {
  audio: { icon: "fileAudio", tip: "Audio" },
  image: { icon: "fileImage", tip: "Image" },
  pdf: { icon: "fileText", tip: "PDF" },
  video: { icon: "fileVideo", tip: "Video" },
};

const FORMATS = {
  canvas: { icon: "layers", tip: "Canvas" },
  ipynb: { icon: "bookText", tip: "Notebook" },
  md: { icon: "scroll", tip: "Markdown" },
  html: { icon: "appWindow", tip: "HTML page" },
} as const satisfies Record<Exclude<ArtifactFormat, "media">, { icon: IconName; tip: string }>;

const shown = computed((): { icon: IconName; tip: string } => {
  const kind = FileKind.of(meta.path);
  const media = meta.format === "media" && kind ? MEDIA[kind] : undefined;
  if (media) return media;
  return meta.format === "media" ? FORMATS.html : FORMATS[meta.format];
});
</script>

<template>
  <Tooltip :label="meta.kind === 'web' ? 'Web' : shown.tip">
    <span class="kind">
      <WebFavicon v-if="meta.kind === 'web'" class="site" :address="meta.url ?? ''" :page="page" />
      <Icon v-else class="site" :name="shown.icon" :size="14" />
    </span>
  </Tooltip>
</template>

<style scoped>
.kind {
  @apply inline-flex flex-none;
}

.site {
  @apply text-ink-secondary;
}
</style>
