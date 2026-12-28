<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { clamp } from "es-toolkit";
import z from "zod";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import { PressName } from "~~/shared/utils/press/index.ts";
import type { VisualKind } from "~/utils/visual-frame";

const Point = z.object({ prompt: z.string(), x: z.number(), y: z.number(), width: z.number(), height: z.number() });

const Holds = z.enum(["own", "panel", "parts"]);

const Press = z.object({ name: PressName, values: z.record(z.string(), z.string()) });

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  height: z.number().optional(),
  holds: Holds.optional(),
  link: z.string().optional(),
  point: z.union([z.literal(false), Point]).optional(),
  press: Press.optional(),
  prompt: z.string().optional(),
  width: z.number().optional(),
});

const { kind, text } = defineProps<{ kind: VisualKind; text: string }>();

const ASK_GAP_MS = 1000;

const conversation = inject(ProseKeys.conversation, undefined);
const reply = inject(ProseKeys.reply, undefined);
const files = inject(ProseKeys.files, conversation);
const isBare = inject(ProseKeys.framed, false);
const sidecar = $sidecar();
const { delivery } = $composer();
const toasts = $toasts();
const links = useLinks();
const drawer = useTalker(() => reply?.value?.conversation ?? conversation);
const { frame, isLoaded, isSeen, onLoad, theme } = useThemedFrame({ who: () => drawer.value.color });
const height = ref(0);
const holds = ref<z.infer<typeof Holds>>();
const width = ref(0);
const pointed = shallowRef<z.infer<typeof Point>>();
const firstLook = { theme, who: drawer.value.color };
const cwd = computed(() => sidecar.sessionOf(files)?.cwd);
const { data: pass, isLoaded: isPassed } = useApi(() => (files ? api.file.pass(files) : undefined));
const isReady = computed(() => !files || isPassed.value);
const shown = computed(() =>
  files && pass.value ? { key: files, pass: pass.value, ...filled({ cwd: cwd.value }) } : undefined,
);
const doc = computed(() =>
  VisualFrame.docOf({ isBare, kind, look: firstLook, text, ...filled({ files: shown.value }) }),
);
let askedAt = 0;

// The frame reports where its part sits, so the box is kept inside the frame and a script cannot place a tip elsewhere.
const askBox = computed(() => {
  const at = pointed.value;
  const box = frame.value;
  if (!at || !box) return undefined;
  const left = clamp(at.x, 0, box.clientWidth);
  const top = clamp(at.y, 0, box.clientHeight);
  return {
    height: `${Math.min(at.height, box.clientHeight - top)}px`,
    left: `${box.offsetLeft + left}px`,
    top: `${box.offsetTop + top}px`,
    width: `${Math.min(at.width, box.clientWidth - left)}px`,
  };
});

// The frame holds focus only after a press inside it, which a script in it cannot fake from the parent's side.
const send = (said: string): void => {
  if (document.activeElement !== frame.value || Date.now() - askedAt < ASK_GAP_MS) return;
  if (!conversation) return toasts.show("Only a conversation can take what this sends");
  askedAt = Date.now();
  void delivery.say(conversation, said);
};

const parts = useMessageParts();
const followed = useFollowed();
const lives = computed(() => Object.fromEntries(VisualFrame.livesOf(text).map((of) => [of, followed(of)])));

const tell = (told: { isCleared: true } | { live: Record<string, string> }): void =>
  frame.value?.contentWindow?.postMessage({ channel: FRAMED_CHANNEL, ...told }, "*");

watch([isLoaded, lives], () => isLoaded.value && tell({ live: lives.value }));
watch(
  () => parts?.drawn.value,
  (now) => !now && tell({ isCleared: true }),
);

// The frame can say anything, so a pick only shows a button of Sidecar's own, which says what it does and takes the press.
const pick = (picked: z.infer<typeof Press>): void => {
  if (parts && !parts.held.value && document.activeElement === frame.value) parts.drawn.value = picked;
};

useEventListener(window, "message", (event: MessageEvent) => {
  if (!frame.value?.contentWindow || event.source !== frame.value.contentWindow) return;
  const said = Said.safeParse(event.data);
  if (!said.success) return;
  if (said.data.height) height.value = said.data.height;
  if (said.data.holds) holds.value = said.data.holds;
  if (said.data.width) width.value = said.data.width;
  if (said.data.link) void links.open(said.data.link);
  if (said.data.press) pick(said.data.press);
  if (said.data.prompt) send(said.data.prompt);
  if (said.data.point === false) pointed.value = undefined;
  if (said.data.point) pointed.value = said.data.point;
});
</script>

<template>
  <div
    ref="root"
    class="visual"
    data-region="visual"
    :data-holds="holds"
    :data-sized="!!height"
    :style="width ? { '--natural': `${width}px` } : undefined"
  >
    <iframe
      v-if="isSeen && isReady"
      ref="frame"
      sandbox="allow-scripts"
      :srcdoc="doc"
      :style="{ height: `${height}px` }"
      :title="kind === 'svg' ? 'Drawing' : 'Widget'"
      @load="onLoad"
      @pointerleave="pointed = undefined"
    />
    <div v-if="pointed && askBox" class="ask" aria-hidden="true" :style="askBox">
      <Tooltip :label="VisualFrame.tipOf(pointed.prompt)" open>
        <span class="ask-box" />
      </Tooltip>
    </div>
  </div>
</template>

<style scoped>
.visual {
  --natural: --spacing(110);
  @apply relative min-h-12;
}

/* A frame has no width of its own, so a bubble with few words would shrink the drawing to theirs. */
.visual::before {
  @apply block w-(--natural) max-w-full content-[""];
}

.visual[data-sized="true"] {
  @apply min-h-0;
}

iframe {
  @apply block w-full border-0 opacity-0 transition-opacity duration-base ease-out motion-reduce:transition-none;
}

.visual[data-holds="parts"] {
  @apply rounded-lg bg-surface p-3;
}

.visual[data-holds="panel"] iframe {
  @apply rounded-lg;
}

.visual[data-sized="true"] iframe {
  @apply opacity-100;
}

.ask {
  @apply pointer-events-none absolute;
}

.ask > :deep(.ink-tip),
.ask-box {
  @apply block size-full;
}
</style>
