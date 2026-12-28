<script lang="ts" setup>
import { Button, ErrorLine, Icon, TextField } from "@cela/design";
import type { ComponentPublicInstance } from "vue";
import type { PressLook } from "~/composables/press";
import type { PressPick } from "~/utils/press";

const { isBusy, line, picks, risk, said, state, title } = defineProps<
  PressLook & {
    label: string;
    line?: string;
    picks: PressPick[];
    risk?: string;
    title?: string;
  }
>();
const emit = defineEmits<{ pick: [pick: PressPick] }>();
defineSlots<{ after?: () => unknown; default?: () => unknown; picks?: () => unknown }>();

const frame = useChatFrame();
const answer = useTemplateRef<ComponentPublicInstance>("answer");
const asking = ref<PressPick>();
const note = ref("");

const isOpen = computed(() => !said && !state && picks.length > 0);

const send = async (pick: PressPick, from: Element): Promise<void> => {
  const was = Motion.lookOf(from);
  emit("pick", pick);
  await nextTick();
  if (answer.value) Motion.grow(answer.value.$el, was);
};

const pick = (one: PressPick, from: Element): void => {
  if (one.asks) asking.value = one;
  else void send(one, from);
};

const sendBack = (event: Event): void => {
  const text = note.value.trim();
  const from = event instanceof SubmitEvent && event.submitter;
  if (asking.value && text && from) void send({ ...asking.value, text, label: `${asking.value.label}: ${text}` }, from);
};
</script>

<template>
  <section :aria-label="label" class="card" data-region="press-card" :data-plain="!frame">
    <PressWords v-if="title" :has-more="!!$slots.default">
      <p class="words">{{ title }}</p>
      <p v-if="line" class="words">{{ line }}</p>
      <p v-if="risk" class="words" data-kind="risk">{{ risk }}</p>
    </PressWords>
    <slot />
    <p v-if="earlier && isOpen" class="state" data-slides>You answered an earlier one at {{ earlier }}</p>
    <form v-if="isOpen && asking" class="note" @submit.prevent="sendBack">
      <TextField v-model="note" autofocus :label="asking.asks ?? ''" />
      <div class="ends">
        <Button :disabled="isBusy" size="lg" @click="asking = undefined">Cancel</Button>
        <Button :disabled="isBusy || !note.trim()" size="lg" type="submit" variant="primary">{{ asking.label }}</Button>
      </div>
    </form>
    <PressPicks
      v-else-if="isOpen"
      class="picks"
      :is-busy="isBusy"
      :is-plain="!frame"
      :label="title ?? label"
      :picks="picks"
      @pick="pick"
    >
      <slot name="picks" />
    </PressPicks>
    <ConversationBubble
      v-if="said && frame"
      ref="answer"
      :at="at"
      :below="frame.below && !$slots.after"
      class="answer"
      side="mine"
      :tick="tick"
    >
      <p class="words">{{ said }}</p>
    </ConversationBubble>
    <p v-else-if="said" class="state" data-slides>
      <Icon name="check" :size="14" />
      {{ said }}
      <time>{{ When.clock(at) }}</time>
    </p>
    <slot v-if="said" name="after" />
    <p v-if="state" class="state" data-slides>{{ state }}</p>
    <ErrorLine v-if="error" class="missed" data-slides :text="error" />
  </section>
</template>

<style scoped>
.card {
  @apply flex w-full flex-col gap-0.75;
}

.card[data-plain="true"] {
  @apply gap-1.5 [--ink-beside:0px];
}

.words,
.card[data-plain="true"] .words {
  @apply m-0;
}

.words + .words,
.card[data-plain="true"] .words + .words {
  @apply mt-2.5;
}

.words[data-kind="risk"] {
  @apply mt-1 ink-text-small text-ink-secondary;
}

.words:last-of-type {
  @apply stamp-room;
}

.picks,
.note,
.answer {
  @apply mt-2.75;
}

.note {
  @apply flex w-90 max-w-full flex-col gap-1.5 self-end;
}

.note :deep(.ink-field) {
  @apply max-w-none;
}

.ends {
  @apply flex justify-end gap-1.5;
}

.state {
  @apply m-0 mt-1.5 flex items-center gap-1.5 self-end ink-text-small text-ink-secondary tabular-nums;
}

.missed {
  @apply mt-1.5 self-end;
}

.card[data-plain="true"] :is(.state, .missed, .note) {
  @apply self-start;
}
</style>
