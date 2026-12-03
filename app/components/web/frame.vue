<script lang="ts" setup>
import type { WebviewTag } from "~/composables/useWebviewShell";
import type { FrameAnchor, FrameMark } from "~/types/frame";
import { type AgentMessage, isEnvelope } from "~~/lib/web/page/protocol";
import type { PickBox } from "~~/shared/types/pick";
import type { WebArrival } from "~~/shared/types/web";

const {
  canAsk = false,
  inset = 0,
  slug,
  url,
} = defineProps<{
  canAsk?: boolean;
  /** Room the notes hold at the inline end, taken by narrowing the frame since padding a live site's root breaks fixed layouts. */
  inset?: number;
  slug: string;
  url: string;
}>();

const emit = defineEmits<{
  anchors: [anchors: FrameAnchor[]];
  load: [];
  marks: [marks: FrameMark[]];
  page: [how: WebArrival];
}>();

const web = $web();
const find = $find();
const artifact = $artifact();
const look = useTheme();
const { partition } = sidecarShell();
const IPC = "sidecar";
const view = ref<WebviewTag>();
const src = ref<string>();
const { closePopup, onFound, placePopup, popup } = useWebviewShell(view);

const onTarget = ({ url }: { url: string }): void => {
  artifact.link = url || undefined;
};

const rect = (): DOMRect | undefined => view.value?.getBoundingClientRect();
const scale = ref(1);

// A webview keeps a zoom per site, so the page's pixels drift from the sidecar's and its boxes need converting.
const measureScale = async (): Promise<void> => {
  const ratio: unknown = await view.value?.executeJavaScript("devicePixelRatio").catch(() => undefined);
  if (typeof ratio === "number" && ratio > 0) scale.value = ratio / window.devicePixelRatio;
};

const start = (): void => {
  src.value = web.page?.url ?? url;
};

// The page measures in its own zoomed pixels and the capture takes the view's, so the box is scaled and cut to what shows.
const capture = async ({ height, width, x, y }: PickBox): Promise<Blob | undefined> => {
  const tag = view.value;
  if (!tag) return undefined;
  const by = scale.value;
  const left = Math.max(0, Math.round(x * by));
  const top = Math.max(0, Math.round(y * by));
  const right = Math.min(tag.clientWidth, Math.round((x + width) * by));
  const bottom = Math.min(tag.clientHeight, Math.round((y + height) * by));
  if (right <= left || bottom <= top) return undefined;
  const image = await tag.capturePage({ height: bottom - top, width: right - left, x: left, y: top });
  if (image.isEmpty()) return undefined;
  const [, data = ""] = image.toDataURL().split(",");
  return new Blob([Uint8Array.from(atob(data), (char) => char.charCodeAt(0))], { type: "image/png" });
};

const { receive } = useWebAgent({
  capture,
  deliver: (envelope) => view.value?.send(IPC, envelope),
  events: {
    anchors: (anchors) => emit("anchors", anchors),
    marks: (marks) => emit("marks", marks),
    page: (how) => emit("page", how),
  },
  owner: () => ({ canAsk, slug }),
  rect,
  scale: () => scale.value,
});

const onReady = (): void => {
  if (web.state === "starting") web.state = "live";
  if (find.isOpen) find.rerun();
  void measureScale();
};

const onStop = (): void => {
  web.isBusy = false;
  emit("load");
};

// -3 is an aborted load, which a site's own redirect or a cancelled subresource raises and the page recovers from.
const onFail = (event: { errorCode: number; isMainFrame: boolean }): void => {
  if (!event.isMainFrame || event.errorCode === -3) return;
  web.state = "down";
  web.isBusy = false;
};

// The webview carries the agent's messages over its host channel, since a real page cannot postMessage the sidecar window.
const onIpc = (event: { args: unknown[]; channel: string }): void => {
  if (event.channel !== IPC) return;
  const [message] = event.args;
  if (isEnvelope<AgentMessage>(message)) receive(message);
};

useBrowserKeys();

watch(() => web.edition, start);
watch(
  () => slug,
  () => {
    find.close();
    start();
  },
  { immediate: true },
);
</script>

<template>
  <div class="web" data-region="web-frame" :style="{ paddingInlineEnd: inset ? `${inset}px` : undefined }">
    <span class="progress" aria-hidden="true" data-region="web-progress" :data-busy="web.isBusy" />
    <webview
      v-if="src"
      ref="view"
      :key="`${slug}:${web.edition}`"
      allowpopups
      :data-popup="!!popup"
      :data-state="web.state"
      :partition="partition"
      :src="src"
      :style="{ colorScheme: look.theme.value }"
      :title="`Live page ${slug}`"
      @did-fail-load="onFail"
      @did-start-loading="web.isBusy = true"
      @did-stop-loading="onStop"
      @dom-ready="onReady"
      @found-in-page="onFound"
      @ipc-message="onIpc"
      @update-target-url="onTarget"
    />
    <p v-if="web.state === 'starting'" class="pending breathe">Opening the page…</p>
    <WebPopupSheet v-if="popup" :opener="popup.opener" :origin="popup.origin" @close="closePopup" @place="placePopup" />
  </div>
</template>

<style scoped>
.web {
  @apply relative min-h-0 min-w-0 flex-1 overflow-hidden bg-surface;
}

/* Filled absolutely because an Electron <webview> does not take a percentage height the way an iframe does. */
webview {
  @apply absolute inset-0 border-0 transition-opacity duration-quick ease-out;
}

/* Held back until the agent is up, so a half-parsed page never shows under the loading line. */
webview[data-state="starting"] {
  @apply opacity-0;
}

/* A webview always composites over page DOM, so hide it while the OAuth sheet is up or its scrim and header render behind it. */
webview[data-popup="true"] {
  @apply invisible;
}

.pending {
  @apply absolute inset-0 m-0 grid place-content-center text-center ink-text-body text-ink-secondary;
}

/* Done, it runs to the end before it fades, so a quick page still reads as finished rather than cut off. */
.progress {
  @apply pointer-events-none absolute inset-x-0 top-0 bottom-auto z-1 h-0.5 origin-left bg-invert opacity-0;
  transition:
    transform var(--duration-quick) var(--ease-out),
    opacity var(--duration-base) var(--ease-out) var(--duration-quick);
}

.progress[data-busy="true"] {
  @apply opacity-100 transition-none;
  animation: creep 12s var(--ease-out) forwards;
}

@keyframes creep {
  from {
    transform: scaleX(0.04);
  }

  to {
    transform: scaleX(0.92);
  }
}

@media (prefers-reduced-motion: reduce) {
  .progress[data-busy="true"] {
    @apply animate-none opacity-60;
  }
}
</style>
