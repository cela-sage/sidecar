<script lang="ts" setup>
import { Fold } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import z from "zod";
import { FRAMED_CHANNEL } from "~~/lib/web/page/protocol";
import { PressName } from "~~/shared/utils/press/index.ts";
import { PressLines } from "~/utils/press";
import type { PressedAnswer } from "~/utils/question/answer";
import type { VisualKind } from "~/utils/visual-frame";

const Holds = z.enum(["own", "panel", "parts"]);

const Press = z.object({ name: PressName, values: z.record(z.string(), z.string()) });

const Said = z.object({
  channel: z.literal(FRAMED_CHANNEL),
  height: z.number().optional(),
  holds: Holds.optional(),
  link: z.string().optional(),
  press: Press.optional(),
  prompt: z.string().optional(),
  width: z.number().optional(),
});

const { kind, text } = defineProps<{ kind: VisualKind; text: string }>();

const SEND = "Send";
const ANSWERS: PressedAnswer[] = [{ label: SEND }, PressChoices.NO];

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
const asked = ref("");
const isAsking = ref(false);
const card = useTemplateRef<HTMLElement>("card");
const words = useStill(
  () => asked.value,
  () => card.value ?? undefined,
);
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

// The frame holds focus only after a press inside it, and it can say anything, so its words wait here for the user's Send.
const ask = (said: string): void => {
  if (document.activeElement !== frame.value) return;
  if (!conversation) return toasts.show("Only a conversation can take what this sends");
  asked.value = said;
  isAsking.value = true;
};

const answer = (label: string): void => {
  isAsking.value = false;
  if (conversation && label === SEND) void delivery.say(conversation, words.value);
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
  if (said.data.prompt) ask(said.data.prompt);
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
    />
    <Fold :open="isAsking">
      <div v-if="words" ref="card">
        <QuestionAnswers :is-answering="!isAsking" :options="ANSWERS" question="Send this as you?" @pick="answer">
          <PressDeeds :lines="[PressLines.sayOf(words)]" />
        </QuestionAnswers>
      </div>
    </Fold>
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
</style>
