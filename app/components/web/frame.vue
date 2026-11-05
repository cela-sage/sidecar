<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";
import type { WebviewTag } from "~/composables/useWebviewShell";
import type { FrameAnchor, FrameMark } from "~/types/frame";
import type { ProxyPlace } from "~~/lib/web/host";
import { type AgentMessage, CHANNEL, type Envelope } from "~~/lib/web/page/protocol";
import type { WebArrival, WebServeReply } from "~~/shared/types/web";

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

// Everything but leaving: a site can never navigate the sidecar window itself, whatever its links or scripts ask.
const SANDBOX = [
  "allow-downloads",
  "allow-forms",
  "allow-modals",
  "allow-orientation-lock",
  "allow-pointer-lock",
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-presentation",
  "allow-same-origin",
  "allow-scripts",
  "allow-storage-access-by-user-activation",
  "allow-top-navigation-to-custom-protocols",
].join(" ");

const web = $web();
const find = $find();
const artifact = $artifact();
const look = useTheme();
const shellApi = sidecarShell();
// The desktop shell renders the artifact as a real top-level page in a webview; without it the proxy frame is the light option.
const shell = !!shellApi;
const IPC = "sidecar";
const frame = ref<HTMLIFrameElement>();
const view = ref<WebviewTag>();
const place = ref<ProxyPlace>();
// The frame moves between the artifact's hosts as it goes from site to site, and a message only reaches the one it is on.
const on = ref<string>();
const src = ref<string>();
const { closePopup, onFound, placePopup, popup } = useWebviewShell({ shellApi, view });
let started = 0;

function onTarget({ url }: { url: string }): void {
  artifact.link = url || undefined;
}

const rect = (): DOMRect | undefined => (frame.value ?? view.value)?.getBoundingClientRect();
const scale = ref(1);

// A webview keeps a zoom per site, so the page's pixels drift from the sidecar's and its boxes need converting.
async function measureScale(): Promise<void> {
  const ratio: unknown = await view.value?.executeJavaScript("devicePixelRatio").catch(() => undefined);
  if (typeof ratio === "number" && ratio > 0) scale.value = ratio / window.devicePixelRatio;
}

async function start(): Promise<void> {
  const run = ++started;
  if (shell) {
    src.value = web.page?.url ?? url;
    return;
  }
  place.value = undefined;
  try {
    const got = await $fetch<WebServeReply>(`/api/web/${slug}/serve`, { method: "POST" });
    if (run !== started) return;
    const next = Web.placeOf({ here: new URL(location.href), port: got.port });
    const to = Web.proxied(web.page?.url ?? url, next);
    if (!to) throw new Error(`${url} has no address inside the artifact`);
    place.value = next;
    src.value = to;
    on.value = new URL(to).origin;
  } catch {
    if (run === started) {
      web.state = "unreachable";
      web.isBusy = false;
    }
  }
}

function isOurs(origin: string): boolean {
  const at = place.value;
  return !!at && URL.canParse(origin) && new URL(origin).port === String(at.port) && !!Web.upstream(origin, at.base);
}

function realUrl(raw: string): string | undefined {
  if (shell) return raw;
  return (place.value && Web.upstream(raw, place.value.base))?.href;
}

const { greet, receive } = useWebAgent({
  deliver: (envelope) => {
    if (shell) view.value?.send(IPC, envelope);
    else if (on.value) frame.value?.contentWindow?.postMessage(envelope, on.value);
  },
  events: {
    anchors: (anchors) => emit("anchors", anchors),
    marks: (marks) => emit("marks", marks),
    page: (how) => emit("page", how),
  },
  locate: (to) => (shell ? to : place.value && Web.proxied(to, place.value)),
  owner: () => ({ canAsk, slug }),
  realUrl,
  rect,
  scale: () => scale.value,
});

function onLoad(): void {
  if (!place.value) return;
  web.isBusy = false;
  greet();
  emit("load");
}

function onReady(): void {
  if (web.state === "starting") web.state = "live";
  if (find.isOpen) find.rerun();
  void measureScale();
}

function onStop(): void {
  web.isBusy = false;
  emit("load");
}

// -3 is an aborted load, which a site's own redirect or a cancelled subresource raises and the page recovers from.
function onFail(event: { errorCode: number; isMainFrame: boolean }): void {
  if (!event.isMainFrame || event.errorCode === -3) return;
  web.state = "down";
  web.isBusy = false;
}

// The webview carries the agent's messages over its host channel, since a real page cannot postMessage the sidecar window.
function onIpc(event: { args: unknown[]; channel: string }): void {
  if (event.channel !== IPC) return;
  const message = event.args[0] as Envelope<AgentMessage>;
  if (message?.channel === CHANNEL) receive(message);
}

useEventListener(window, "message", (event: MessageEvent<Partial<Envelope<AgentMessage>> | undefined>) => {
  if (shell || !isOurs(event.origin) || event.source !== frame.value?.contentWindow) return;
  if (event.data?.channel !== CHANNEL) return;
  on.value = event.origin;
  receive(event.data as Envelope<AgentMessage>);
});

// Zooming the window resizes it, and the webview follows the new zoom.
useEventListener(window, "resize", () => {
  if (shell) void measureScale();
});

useBrowserKeys();

watch(
  () => web.edition,
  () => void start(),
);
watch(
  () => slug,
  () => {
    find.close();
    void start();
  },
  { immediate: true },
);
</script>

<template>
  <div class="web" data-region="web-frame" :style="{ paddingInlineEnd: inset ? `${inset}px` : undefined }">
    <span class="progress" aria-hidden="true" data-region="web-progress" :data-busy="web.isBusy" />
    <iframe
      v-if="!shell && src && place"
      ref="frame"
      :key="`${slug}:${web.edition}`"
      allow="clipboard-read; clipboard-write; fullscreen"
      :data-state="web.state"
      :sandbox="SANDBOX"
      :src="src"
      :style="{ colorScheme: look.theme.value }"
      :title="`Live page ${slug}`"
      @load="onLoad"
    />
    <webview
      v-if="shell && src"
      ref="view"
      allowpopups
      :key="`${slug}:${web.edition}`"
      :data-popup="!!popup"
      :data-state="web.state"
      :partition="shellApi?.partition"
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
    <UiStateMessage v-if="web.state === 'starting'" align="center" class="pending" kind="loading">
      Opening the page…
    </UiStateMessage>
    <WebPopupSheet v-if="popup" :opener="popup.opener" :origin="popup.origin" @close="closePopup" @place="placePopup" />
  </div>
</template>

<style scoped>
.web {
  @apply relative min-h-0 min-w-0 flex-1 overflow-hidden bg-raised;
}

iframe {
  @apply block size-full border-0 transition-opacity duration-(--duration-fast) ease-out;
}

/* Filled absolutely because an Electron <webview> does not take a percentage height the way an iframe does. */
webview {
  @apply absolute inset-0 border-0 transition-opacity duration-(--duration-fast) ease-out;
}

/* Held back until the agent is up, so a half-parsed page never shows under the loading line. */
iframe[data-state="starting"],
webview[data-state="starting"] {
  @apply opacity-0;
}

/* A webview always composites over page DOM, so hide it while the OAuth sheet is up or its scrim and header render behind it. */
webview[data-popup="true"] {
  @apply invisible;
}

.pending {
  @apply absolute inset-0;
}

/* Done, it runs to the end before it fades, so a quick page still reads as finished rather than cut off. */
.progress {
  @apply pointer-events-none absolute inset-x-0 top-0 bottom-auto z-1 h-0.5 origin-left bg-primary opacity-0;
  transition:
    transform var(--duration-fast) var(--ease-out),
    opacity var(--duration-base) var(--ease-out) var(--duration-fast);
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
