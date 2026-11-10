<script lang="ts" setup>
import { useElementVisibility, useEventListener } from "@vueuse/core";
import z from "zod";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import type { VisualKind } from "~/utils/visual-frame";

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  height: z.number().optional(),
  link: z.string().optional(),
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
const isSeen = useElementVisibility(root, { once: true });
const height = ref(0);
const firstTheme = look.theme.value;
const doc = computed(() => VisualFrame.docOf({ kind, text, theme: firstTheme }));
let askedAt = 0;

// The frame holds focus only after a press inside it, which a script in it cannot fake from the parent's side.
const ask = (said: string): void => {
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
  if (said.data.prompt) ask(said.data.prompt);
});

watch(look.theme, (theme) => PageFrame.tell(frame.value ?? undefined, theme));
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
    />
  </div>
</template>

<style scoped>
.visual {
  @apply min-h-12 px-3.5 py-2.5;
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

@media (prefers-reduced-motion: reduce) {
  iframe {
    @apply transition-none;
  }
}
</style>
