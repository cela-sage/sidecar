<script lang="ts" setup>
import { useElementVisibility } from "@vueuse/core";

const { conversation: own, path, slug } = defineProps<{ conversation?: string; path?: string; slug?: string }>();

const sc = useSidecar();
const links = useLinks();
const look = useTheme();
const overlay = $previewOverlay();
const files = own ?? inject(ProseKeys.files, undefined);
const byline = inject(ProseKeys.byline, undefined);
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isSeen = useElementVisibility(root, { once: true });
const isLoaded = ref(false);
const firstTheme = look.theme.value;

const meta = computed(() => (slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined));
const file = computed(() => meta.value?.path ?? path);
const kind = computed(() => file.value && FileKind.of(file.value));
const title = computed(() => meta.value?.title || slug || path?.split("/").at(-1) || "");

// Nothing here listens for a run, so a notebook draws without its buttons, as it does in Files.
const pageSrc = computed(() => {
  if (slug) return `/artifact/${encodeURIComponent(slug)}?cells=static`;
  if (!path) return undefined;
  return UploadedFiles.srcOf(path) ?? (files && Preview.srcOf({ conversation: files, path }));
});

const src = computed(() => pageSrc.value && PageFrame.srcOf(pageSrc.value, firstTheme));

const open = (): void => {
  if (file.value) void links.open(file.value);
};

const preview = (): void => {
  if (!pageSrc.value) return;
  overlay.open({ byline: byline?.value, kind: "page", path: file.value, src: pageSrc.value, title: title.value });
};

const tell = (): void => PageFrame.tell(frame.value ?? undefined, look.theme.value);

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

watch(look.theme, tell);
</script>

<template>
  <figure v-if="kind && src" ref="root" class="page-frame" @click="preview">
    <figcaption class="bar">
      <span class="title">{{ title }}</span>
      <UiButton size="xs" variant="outline" @click.stop="open">Open</UiButton>
    </figcaption>
    <div
      class="view focusable"
      data-region="page-frame"
      data-tip="Open the preview"
      role="button"
      tabindex="0"
      :aria-label="`Open the preview of ${title}`"
      :data-loaded="isLoaded"
      @keydown.enter.prevent="preview"
      @keydown.space.prevent="preview"
    >
      <iframe
        v-if="isSeen"
        ref="frame"
        sandbox="allow-scripts"
        tabindex="-1"
        :src="src"
        :title="title"
        @load="onLoad"
      />
    </div>
  </figure>
</template>

<style scoped>
.page-frame {
  @apply mx-0 mt-0 mb-[1lh] flex min-w-0 cursor-zoom-in flex-col overflow-hidden rounded-xl border border-border bg-sunken;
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

/* A page that paints no background of its own would show the surface through it. */
iframe {
  @apply pointer-events-none block size-full border-0 bg-white opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.view[data-loaded="true"] iframe {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
