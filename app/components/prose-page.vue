<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip } from "@cela/design";

const { conversation: own, path, slug } = defineProps<{ conversation?: string; path?: string; slug?: string }>();

const sc = useSidecar();
const copy = useCopy();
const links = useLinks();
const look = useTheme();
const overlay = $previewOverlay();
const files = own ?? inject(ProseKeys.files, undefined);
const byline = inject(ProseKeys.byline, undefined);
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isSeen = useSeenOnce(root);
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

const sourceSrc = computed(() => {
  const at = file.value;
  if (!at) return undefined;
  return UploadedFiles.srcOf(at) ?? (files && Preview.srcOf({ conversation: files, isSource: true, path: at }));
});

const open = (): void => {
  if (file.value) void links.open(file.value);
};

const copyFailure = ref<string>();

const copySource = async (): Promise<void> => {
  if (!sourceSrc.value) return;
  copyFailure.value = undefined;
  const text = await $fetch<string>(sourceSrc.value, { responseType: "text" }).catch(() => undefined);
  if (!text) {
    copyFailure.value = "The page's source did not load. Try again once the page has loaded.";
    return;
  }
  await copy(text);
};

const preview = (): void => {
  if (!pageSrc.value) return;
  overlay.open({ byline: byline?.value, kind: "page", path: file.value, src: pageSrc.value, title: title.value });
};

const tell = (): void => PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value });

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

watch(look.theme, tell);
</script>

<template>
  <figure v-if="kind && src" ref="root" class="page-frame group/block" @click="preview">
    <div
      class="view focusable"
      data-region="page-frame"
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
    <BlockTools @click.stop>
      <Tooltip label="Copy the source">
        <IconButton icon="copy" label="Copy the source" size="sm" @click="copySource" />
      </Tooltip>
      <Tooltip label="Open in Files">
        <IconButton icon="external" label="Open in Files" size="sm" @click="open" />
      </Tooltip>
    </BlockTools>
    <ErrorLine v-if="copyFailure" class="copy-failed" :text="copyFailure" @click.stop />
  </figure>
</template>

<style scoped>
.copy-failed {
  @apply mt-2;
}

.page-frame {
  @apply relative mx-0 mt-0 mb-[1lh] min-w-0 cursor-zoom-in;
}

.view {
  @apply h-105;
}

/* A page that paints no background of its own gets a browser's white, not the surface behind it, in either theme. */
iframe {
  @apply pointer-events-none block size-full border-0 opacity-0 transition-opacity duration-base ease-out;
  background-color: white;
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
