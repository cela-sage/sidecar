<script lang="ts" setup>
import { useElementVisibility } from "@vueuse/core";

const { conversation: own, path, slug } = defineProps<{ conversation?: string; path?: string; slug?: string }>();

const sc = useSidecar();
const links = useLinks();
const files = own ?? inject(ProseKeys.files, undefined);
const root = useTemplateRef<HTMLElement>("root");
const isSeen = useElementVisibility(root, { once: true });
const isHeld = ref(false);
const zoom = ref(1);

const meta = computed(() => (slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined));
const file = computed(() => meta.value?.path ?? path);
const kind = computed(() => file.value && FileKind.of(file.value));
const title = computed(() => meta.value?.title || slug || path?.split("/").at(-1) || "");

// Nothing here listens for a run, so a notebook draws without its buttons, as it does in Files.
const src = computed(() => {
  if (slug) return `/artifact/${encodeURIComponent(slug)}?cells=static`;
  if (!path) return undefined;
  return UploadedFiles.srcOf(path) ?? (files && Preview.srcOf({ conversation: files, path }));
});

const open = (): void => {
  if (file.value) void links.open(file.value);
};
</script>

<template>
  <figure v-if="kind && src" ref="root" class="page-frame">
    <figcaption class="bar">
      <span class="title">{{ title }}</span>
      <UiButton size="xs" variant="outline" @click="open">Open</UiButton>
    </figcaption>
    <div class="view" :data-held="isHeld" @pointerdown="isHeld = true" @pointerleave="isHeld = false">
      <PreviewStage v-if="isSeen" v-model:zoom="zoom" is-on-surface :kind="kind" :src="src" />
    </div>
  </figure>
</template>

<style scoped>
.page-frame {
  @apply mx-0 mt-0 mb-[1lh] flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-sunken;
}

.bar {
  @apply flex h-8.5 min-w-0 items-center gap-2 border-b border-b-border pr-1.5 pl-3.5;
}

.title {
  @apply min-w-0 flex-1 truncate typo-caption font-semibold;
}

.view {
  @apply h-105;
}

/* A wheel over the frame keeps scrolling the chat until the frame is pressed. */
.view[data-held="false"] :deep(iframe) {
  @apply pointer-events-none;
}
</style>
