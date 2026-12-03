<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";
import z from "zod";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import { OwnHost } from "~~/shared/utils/own-host";
import { Zoom } from "~~/shared/utils/zoom";

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  escape: z.boolean().optional(),
  link: z.string().optional(),
  wheel: z.number().optional(),
});

const { src, title } = defineProps<{ src: string; title: string }>();
const zoom = defineModel<number>("zoom", { required: true });
const emit = defineEmits<{ close: []; escape: [] }>();

const links = useLinks();
const chrome = useChrome();
const look = useTheme();
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const isLoaded = ref(false);
const framed = PageFrame.srcOf(src, look.theme.value);

const tell = (): void => PageFrame.tell({ frame: frame.value ?? undefined, theme: look.theme.value, zoom: zoom.value });

const onLoad = (): void => {
  isLoaded.value = true;
  tell();
};

// A local file or the sidecar's own host would run outside the sandbox, so only the Open button reaches them.
const follow = (href: string): void => {
  if (!navigator.userActivation.isActive) return;
  const to = URL.parse(href);
  const isWeb = !!to && /^https?:$/.test(to.protocol) && !OwnHost.isOrigin({ host: location.host, origin: to.origin });
  if (!isWeb) return chrome.toast("Press Open to follow this link");
  void links.open(href);
  emit("close");
};

useEventListener(window, "message", (event: MessageEvent) => {
  if (!frame.value?.contentWindow || event.source !== frame.value.contentWindow) return;
  const said = Said.safeParse(event.data);
  if (!said.success) return;
  if (said.data.escape) emit("escape");
  if (said.data.link) follow(said.data.link);
  if (said.data.wheel) zoom.value = Zoom.pinch(zoom.value, said.data.wheel);
});

watch([zoom, look.theme], tell);
</script>

<template>
  <div class="card item" data-region="preview-page" data-theme="light" :data-loaded="isLoaded">
    <iframe ref="frame" data-theme="light" sandbox="allow-scripts" :src="framed" :title="title" @load="onLoad" />
  </div>
</template>

<style scoped>
.card {
  @apply size-full max-w-280 overflow-hidden rounded-xl bg-canvas shadow-float;
}

iframe {
  @apply block size-full border-0 bg-canvas opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.card[data-loaded="true"] iframe {
  @apply opacity-100;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
