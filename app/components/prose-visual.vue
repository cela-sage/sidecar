<script lang="ts" setup>
import { holdTip } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import z from "zod";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import type { VisualKind } from "~/utils/visual-frame";

const Point = z.object({ prompt: z.string(), x: z.number(), y: z.number(), width: z.number(), height: z.number() });

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  height: z.number().optional(),
  link: z.string().optional(),
  point: z.union([z.literal(false), Point]).optional(),
  prompt: z.string().optional(),
});

const { kind, text } = defineProps<{ kind: VisualKind; text: string }>();

const ASK_GAP_MS = 1000;

const conversation = inject(ProseKeys.conversation, undefined);
const prompt = $prompt();
const chrome = useChrome();
const links = useLinks();
const look = useTheme();
const root = useTemplateRef<HTMLElement>("root");
const frame = useTemplateRef<HTMLIFrameElement>("frame");
const ask = useTemplateRef<HTMLElement>("ask");
const isSeen = useSeenOnce(root);
const height = ref(0);
const pointed = shallowRef<z.infer<typeof Point>>();
const firstTheme = look.theme.value;
const doc = computed(() => VisualFrame.docOf({ kind, text, theme: firstTheme }));
let askedAt = 0;

// The frame reports where its part sits, so the box is kept inside the frame and a script cannot place a tip elsewhere.
const askBox = computed(() => {
  const at = pointed.value;
  const box = frame.value;
  if (!at || !box) return undefined;
  const left = Math.min(Math.max(at.x, 0), box.clientWidth);
  const top = Math.min(Math.max(at.y, 0), box.clientHeight);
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
  if (!conversation) return chrome.toast("Only a conversation can take what this sends");
  askedAt = Date.now();
  void prompt.say(conversation, said);
};

useEventListener(window, "message", (event: MessageEvent) => {
  if (!frame.value?.contentWindow || event.source !== frame.value.contentWindow) return;
  const said = Said.safeParse(event.data);
  if (!said.success) return;
  if (said.data.height) height.value = said.data.height;
  if (said.data.link) void links.open(said.data.link);
  if (said.data.prompt) send(said.data.prompt);
  if (said.data.point === false) pointed.value = undefined;
  if (said.data.point) pointed.value = said.data.point;
});

watch(look.theme, (theme) => PageFrame.tell({ frame: frame.value ?? undefined, theme }));
watch(ask, (element) => holdTip(element ?? undefined), { flush: "post" });
</script>

<template>
  <div ref="root" class="visual" data-region="visual" :data-sized="!!height">
    <iframe
      v-if="isSeen"
      ref="frame"
      sandbox="allow-scripts"
      :srcdoc="doc"
      :style="{ height: `${height}px` }"
      :title="kind === 'svg' ? 'Drawing' : 'Widget'"
      @pointerleave="pointed = undefined"
    />
    <span
      v-if="pointed && askBox"
      ref="ask"
      class="ask"
      aria-hidden="true"
      :data-tip="VisualFrame.tipOf(pointed.prompt)"
      :style="askBox"
    />
  </div>
</template>

<style scoped>
.visual {
  @apply relative min-h-12 px-3.5 py-2.5;
}

.visual[data-sized="true"] {
  @apply min-h-0;
}

iframe {
  @apply block w-full border-0 opacity-0 transition-opacity duration-(--duration-base) ease-out;
}

.visual[data-sized="true"] iframe {
  @apply opacity-100;
}

.ask {
  @apply pointer-events-none absolute;
}

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
