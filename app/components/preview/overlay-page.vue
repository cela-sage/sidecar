<script lang="ts" setup>
import { OwnHost } from "~~/shared/utils/own-host";
import { Zoom } from "~~/shared/utils/zoom";

const { src, title } = defineProps<{ src: string; title: string }>();
const zoom = defineModel<number>("zoom", { required: true });
const emit = defineEmits<{ close: []; escape: [] }>();

const links = useLinks();
const chrome = useChrome();
const look = useTheme();
const frame = ref<HTMLIFrameElement>();
const isLoaded = ref(false);
const framed = PageFrame.srcOf(src, look.theme.value);
const page = useFramedPage({ fit: false, frame });

// A local file or the sidecar's own host would run outside the sandbox, so only the Open button reaches them.
const follow = (href: string): void => {
  if (!navigator.userActivation.isActive) return;
  const to = URL.parse(href);
  const isWeb = !!to && /^https?:$/.test(to.protocol) && !OwnHost.isOrigin({ host: location.host, origin: to.origin });
  if (!isWeb) return chrome.toast("Press Open to follow this link");
  void links.open(href);
  emit("close");
};

page.on({
  key: ({ key }) => {
    if (key === "escape") emit("escape");
  },
  link: ({ href }) => follow(href),
  ready: () => page.tell({ type: "zoom", zoom: zoom.value }),
  wheel: ({ delta }) => {
    zoom.value = Zoom.pinch(zoom.value, delta);
  },
});

watch(zoom, (next) => page.tell({ type: "zoom", zoom: next }));
</script>

<template>
  <div class="card item" data-region="preview-page" data-theme="light" :data-loaded="isLoaded">
    <iframe
      ref="frame"
      data-theme="light"
      sandbox="allow-scripts"
      :src="framed"
      :title="title"
      @load="isLoaded = true"
    />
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
