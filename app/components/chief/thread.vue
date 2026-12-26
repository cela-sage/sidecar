<script lang="ts" setup>
const { cards, isShown } = defineProps<{ cards?: HTMLElement; isShown: boolean }>();

const chief = $chief();
const chat = useTemplateRef<HTMLElement>("chat");
const thread = useTemplateRef("thread");
const job = computed(() => (isShown ? chief.job : undefined));

const { foldUp, holder, isMoving, unfold } = useThreadGrowth({
  cards: () => cards ?? chat.value ?? undefined,
  chat: () => chat.value ?? undefined,
  isPlaced: () => chief.place !== "moving",
  isRead: () => !!thread.value?.isRead,
  key: () => job.value?.id,
});
</script>

<template>
  <div class="prompt" :data-holder="holder" :data-moves="isMoving">
    <div ref="chat" class="chat" :inert="holder !== 'chat'"><slot /></div>
    <Transition :css="false" @enter="unfold" @leave="foldUp">
      <div v-if="job" :key="job.id" class="thread">
        <HelperPrompt ref="thread" :helper="job" @back="chief.call" />
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.prompt {
  @apply relative;
}

.chat {
  @apply relative isolate;
}

.thread {
  @apply relative z-1;
}

.prompt[data-holder="thread"] .chat,
.prompt[data-holder="chat"] .thread {
  @apply absolute inset-x-0 bottom-0;
}

.prompt[data-holder="thread"][data-moves="false"] .chat,
.prompt[data-holder="chat"][data-moves="false"] .thread {
  @apply opacity-0;
}
</style>
