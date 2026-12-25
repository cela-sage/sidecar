<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip, useSeenOnce } from "@cela/design";

const { conversation: own, path, slug } = defineProps<{ conversation?: string; path?: string; slug?: string }>();

const sc = useSidecar();
const copy = useCopy();
const links = useLinks();
const look = useTheme();
const { run: readText } = useAction(api.file.text);
const files = own ?? inject(ProseKeys.files, undefined);
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isSeen = useSeenOnce(root);
const isLoaded = ref(false);
const firstTheme = look.theme.value;

const meta = computed(() => (slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined));
const file = computed(() => meta.value?.path ?? path);
const kind = computed(() => file.value && FileKind.of(file.value));
const title = computed(() => meta.value?.title || slug || path?.split("/").at(-1) || "");
const words = computed(() => meta.value?.preview?.replace(title.value, "").trim());
const failure = ref<string>();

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

const open = async (): Promise<void> => {
  if (!file.value) return;
  failure.value = undefined;
  failure.value = await links.open(file.value, { quiet: true });
};

const copySource = async (): Promise<void> => {
  if (!sourceSrc.value) return;
  failure.value = undefined;
  const text = await readText(sourceSrc.value).catch(() => undefined);
  if (!text) {
    failure.value = "The page's source did not load. Try again once the page has loaded.";
    return;
  }
  await copy(text);
};

const tell = (): void => PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value });

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

watch(look.theme, tell);
</script>

<template>
  <figure v-if="kind && src" ref="root" class="page-frame group/block" @click="open">
    <div
      class="view focusable"
      data-region="page-frame"
      role="button"
      tabindex="0"
      :aria-label="`Open ${title}`"
      :data-loaded="isLoaded"
      @keydown.enter.prevent="open"
      @keydown.space.prevent="open"
    >
      <!-- the page's own words, so its place is never empty while it loads -->
      <span class="still" aria-hidden="true"
        ><span class="title">{{ title }}</span
        >{{ words }}</span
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
    </BlockTools>
    <ErrorLine v-if="failure" class="failed" :text="failure" @click.stop />
  </figure>
</template>

<style scoped>
.failed {
  @apply mt-2;
}

.page-frame {
  @apply relative mx-0 mt-0 mb-[1lh] min-w-0 cursor-pointer;
}

.view {
  @apply relative h-105 overflow-hidden rounded-xl;
}

/* The width a page asks for, which the message around it caps. */
.view::before {
  @apply block w-135 content-[""];
}

.still {
  @apply absolute inset-0 flex flex-col gap-3 p-6 ink-text-body text-ink-secondary;
}

.title {
  @apply ink-text-heading text-ink;
}

/* A page that paints no background of its own gets a browser's white, not the surface behind it, in either theme. */
iframe {
  @apply pointer-events-none relative block size-full border-0 opacity-0 transition-opacity duration-base ease-out;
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
