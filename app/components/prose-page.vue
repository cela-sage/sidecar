<script lang="ts" setup>
import { useElementVisibility, useEventListener } from "@vueuse/core";
import z from "zod";
import { FRAMED_CHANNEL, type FramedState } from "~~/lib/web/page/protocol";
import { OwnHost } from "~~/shared/utils/own-host";
import { Zoom } from "~~/shared/utils/zoom";

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  link: z.string().optional(),
  wheel: z.number().optional(),
});

const { conversation: own, path, slug } = defineProps<{ conversation?: string; path?: string; slug?: string }>();

const sc = useSidecar();
const links = useLinks();
const chrome = useChrome();
const look = useTheme();
const files = own ?? inject(ProseKeys.files, undefined);
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isSeen = useElementVisibility(root, { once: true });
const isHeld = ref(false);
const isLoaded = ref(false);
const firstTheme = look.theme.value;
let zoom = 1;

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

// The query paints the first frame in the app's theme, and later a message changes it, since a reload would lose the page's state.
const src = computed(() => {
  if (!pageSrc.value) return undefined;
  const url = new URL(pageSrc.value, location.origin);
  url.searchParams.set("framed", firstTheme);
  return `${url.pathname}${url.search}`;
});

const open = (): void => {
  if (file.value) void links.open(file.value);
};

const tell = (): void => {
  const state: FramedState = { channel: FRAMED_CHANNEL, theme: look.theme.value, zoom };
  frame.value?.contentWindow?.postMessage(state, "*");
};

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

// A local file or the sidecar's own host would run outside the sandbox, so only the Open button reaches them.
const follow = (href: string): void => {
  if (!navigator.userActivation.isActive) return;
  const to = URL.parse(href);
  const isWeb = !!to && /^https?:$/.test(to.protocol) && !OwnHost.isOrigin({ host: location.host, origin: to.origin });
  if (isWeb) void links.open(href);
  else chrome.toast("Press Open to follow this link");
};

useEventListener(window, "message", (event: MessageEvent) => {
  if (!frame.value?.contentWindow || event.source !== frame.value.contentWindow) return;
  const said = Said.safeParse(event.data);
  if (!said.success) return;
  if (said.data.link) follow(said.data.link);
  if (!said.data.wheel) return;
  zoom = Zoom.pinch(zoom, said.data.wheel);
  tell();
});

watch(look.theme, tell);
</script>

<template>
  <figure v-if="kind && src" ref="root" class="page-frame">
    <figcaption class="bar">
      <span class="title">{{ title }}</span>
      <UiButton size="xs" variant="outline" @click="open">Open</UiButton>
    </figcaption>
    <div
      class="view"
      data-region="page-frame"
      :data-held="isHeld"
      :data-loaded="isLoaded"
      @pointerdown="isHeld = true"
      @pointerleave="isHeld = false"
    >
      <iframe v-if="isSeen" ref="frame" sandbox="allow-scripts" :src="src" :title="title" @load="onLoad" />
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

/* A page that paints no background of its own would show the surface through it. */
iframe {
  @apply block size-full border-0 bg-white opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.view[data-loaded="true"] iframe {
  @apply opacity-100;
}

/* A wheel over the frame keeps scrolling the chat until the frame is pressed. */
.view[data-held="false"] iframe {
  @apply pointer-events-none;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
