<script lang="ts" setup>
import { AgentAvatar, Button } from "@cela/design";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";
import type { Reply } from "~/stores/project/replies";
import { vHug } from "~/utils/hug";

const PRESSED = "a, button, [role='button'], [role='menu']";

const np = $newProject();
const flow = $projectFlow();
const chart = $projectChart();
const rules = $projectRule();
const voices = $projectVoices();
const creation = $projectCreation();
const replies = $projectReplies();
const ask = $projectAsk();
const hand = $projectTeam();
const claude = $setup();
const setup = $setupScene();
const field = useTemplateRef<HTMLTextAreaElement>("field");

const offered = computed(() => (ask.isBusy || flow.filming ? [] : replies.list));
// What was on offer is still there while the prompt folds over it.
const shown = ref<Reply[]>([]);
watch(offered, (now) => (shown.value = now.length ? now : shown.value), { immediate: true });

const canGoBack = computed(() => flow.step !== "running");
const lead = computed(() => chart.find(rules.open ?? voices.open ?? "")?.domain.lead);
const face = computed(() =>
  lead.value ? faceOf({ name: lead.value, role: "DL" }) : faceOf({ name: "Chief of Staff", role: "EA" }),
);
const hint = computed(() => {
  if (flow.step === "setup") return setup.hint;
  if (!lead.value) return "Ask Chief of Staff";
  return `Tell ${lead.value} ${rules.open ? "what to change" : "how to text"}`;
});

const canSend = computed(() => !!ask.text.trim());
const send = (): void => {
  const told = ask.text.trim();
  if (!told) return;
  ask.text = "";
  void ask.send(told);
};
const answerFirst = (): void => {
  const [first] = offered.value;
  if (first) void ask.answer(first);
};
const enter = (): void => {
  if (canSend.value) send();
  else answerFirst();
};

const goBack = (): void => {
  if (rules.open) rules.close();
  else if (voices.open) voices.close();
  else if (ask.isBusy) ask.hush();
  else if (claude.asking) claude.asking = undefined;
  else if (canGoBack.value) void flow.goBack();
};

const isTyping = computed(() => rules.isTyping || !!hand.typing);
const isPressed = (): boolean => !!document.activeElement?.closest(PRESSED);
useShortcuts(
  {
    Enter: () => !isPressed() && !isTyping.value && answerFirst(),
    "Mod+Enter": { inInput: true, run: () => (creation.made ? false : answerFirst()) },
    "Mod+Z": {
      inInput: true,
      run: () =>
        flow.step === "chart" && !rules.open && !hand.typing && !ask.text && np.isEdited ? ask.undo() : false,
    },
  },
  { dismiss: goBack, layer: Layer.Surface },
);

const focus = (): void => field.value?.focus({ preventScroll: true });
watch(
  () => ask.caret,
  async (caret) => {
    if (!caret) return;
    await nextTick();
    focus();
    field.value?.setSelectionRange(caret.at, caret.at);
    ask.caret = undefined;
  },
);
watch([() => flow.step, () => rules.open, () => voices.open, () => hand.typing], ([, ruled, , typing]) => {
  if (!ruled && !typing) void nextTick(focus);
});
onMounted(focus);
defineExpose({ answerFirst });
</script>

<template>
  <div class="foot" data-region="onboarding-prompt">
    <div v-if="ask.mine" :key="ask.mine.told" class="mine" :data-gone="ask.mine.isGone">
      <p v-hug class="told">{{ ask.mine.told }}</p>
      <span v-if="ask.mine.isRead" class="seen" aria-label="Seen" role="img">👀</span>
    </div>
    <ComposerDock
      :can-send="canSend"
      :leaves="canGoBack ? 'Go back' : undefined"
      :tray-open="offered.length > 0"
      @leave="goBack"
      @send="send"
    >
      <template #tray>
        <div class="replies" :inert="!offered.length">
          <Button
            v-for="(one, at) in shown"
            :key="one.say"
            :kbd="at ? undefined : isTyping ? '⌘↵' : '↵'"
            :variant="at ? 'secondary' : 'primary'"
            @click="ask.answer(one)"
          >
            {{ one.say }}
          </Button>
        </div>
      </template>
      <template #start><AgentAvatar :key="face.name" class="hears" :size="28" v-bind="face" /></template>
      <template #input>
        <textarea
          ref="field"
          v-model="ask.text"
          class="field ink-composer__input"
          :aria-label="hint"
          :placeholder="hint"
          rows="1"
          @keydown.enter.exact.prevent.stop="enter"
        />
      </template>
    </ComposerDock>
  </div>
</template>

<style scoped>
.foot {
  @apply absolute inset-x-0 bottom-0 z-5;
}

.replies {
  @apply flex flex-wrap gap-2 px-1 pt-1 pb-2;
}

.replies :deep(.ink-btn) {
  @apply px-3.5 ink-text-body-lg font-medium;
}

.field {
  @apply field-sizing-content max-h-34 scrollbar-none py-1.5 ink-text-heading font-normal;
}

.hears {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
  @apply motion-reduce:animate-none;
}

.mine {
  @apply absolute right-[calc(50%-min(50%---spacing(4),--spacing(106)))] bottom-[calc(100%+--spacing(2))] z-1 max-w-[min(100%---spacing(16),--spacing(200))] origin-bottom-right transition-[translate,scale,opacity] duration-slow ease-out;
  animation: mine var(--duration-arrive) var(--ease-out);
  @apply motion-reduce:animate-none motion-reduce:transition-none;
}

.mine[data-gone="true"] {
  @apply pointer-events-none translate-y-5 scale-86 opacity-0;
}

@keyframes mine {
  from {
    translate: 0 --spacing(5);
    scale: 0.86;
    opacity: 0;
  }
}

/* The window's own prompt stands under this one, and takes over from it. */
.over[data-phase="opening"] .foot {
  @apply invisible;
}

.told {
  @apply m-0 line-clamp-4 rounded-bubble rounded-br-md px-4.5 py-2 ink-text-heading font-normal text-ink;
  background: color-mix(in srgb, var(--ink) 20%, var(--surface-raised));
}

.seen {
  @apply absolute -top-5 -left-5.5 grid h-7.5 w-9 place-items-center rounded-full bg-surface-raised ink-text-subheading ring-2 inset-ring-2 ring-surface;
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
  @apply motion-reduce:animate-none;
}
</style>
