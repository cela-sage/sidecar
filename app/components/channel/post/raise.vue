<script lang="ts" setup>
import { AgentAvatar, Button, QuestionOption, type Agent } from "@cela/design";
import { useResizeObserver } from "@vueuse/core";

const LINES = 4;
const LETTERS = "ABC";

const { agent, kicker, name, post, text } = defineProps<{
  agent: Agent;
  kicker: string;
  name: string;
  post: string;
  text: string;
}>();
const emit = defineEmits<{ pick: [choice: RaiseAnswer["emoji"] | "other"] }>();

const body = useTemplateRef<HTMLElement>("body");
const isClipped = ref(false);
const isOpen = ref(false);
const answers = computed(() => ChannelRaise.answers({ text: post, name }));

const measure = (): void => {
  if (body.value && !isOpen.value) isClipped.value = body.value.scrollHeight > body.value.clientHeight + 1;
};

const open = (): void => {
  if (!window.getSelection()?.toString()) isOpen.value = true;
};

useResizeObserver(body, measure);
watch(
  () => text,
  () => void nextTick(measure),
);
</script>

<template>
  <section aria-label="Question" class="ink-question">
    <div class="ink-question__kicker">
      <AgentAvatar v-bind="agent" :size="16" state="needs" />
      {{ kicker }}
    </div>
    <h3
      ref="body"
      class="ink-question__title title"
      :data-expandable="isClipped && !isOpen"
      :data-open="isOpen"
      :style="{ '--lines': LINES }"
      @click="open"
    >
      {{ text }}
    </h3>
    <Button v-if="isClipped && !isOpen" class="read" size="sm" variant="ghost" @click="isOpen = true">Read all</Button>
    <QuestionOption
      v-for="(one, at) in answers"
      :key="one.label"
      :label="one.label"
      :letter="LETTERS.charAt(at)"
      :reason="one.reason"
      @click="emit('pick', one.emoji)"
    />
    <QuestionOption
      class="ink-question__option--other"
      label="Something else"
      :letter="LETTERS.charAt(answers.length)"
      @click="emit('pick', 'other')"
    />
    <div class="ink-question__footer">Your answer wakes {{ name }}.</div>
  </section>
</template>

<style scoped>
.title {
  @apply text-pretty wrap-anywhere;
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: var(--lines);
}

.title[data-expandable="true"] {
  @apply cursor-pointer;
}

.title[data-open="true"] {
  @apply select-text;
  -webkit-line-clamp: unset;
}

.read {
  @apply mb-1;
}
</style>
