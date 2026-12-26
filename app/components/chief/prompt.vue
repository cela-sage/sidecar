<script lang="ts" setup>
const chief = $chief();
const chat = useTemplateRef<HTMLElement>("chat");
const thread = useTemplateRef("thread");

const { foldUp, holder, isMoving, unfold } = useThreadGrowth({
  chat: () => chat.value ?? undefined,
  isPlaced: () => chief.place !== "moving",
  isRead: () => !!thread.value?.isRead,
  key: () => chief.job?.id,
});
</script>

<template>
  <div class="prompt" :data-holder="holder" :data-moves="isMoving">
    <div ref="chat" class="chat" :inert="holder !== 'chat'">
      <ConversationPrompt is-chiefs is-quiet />
    </div>
    <Transition :css="false" @enter="unfold" @leave="foldUp">
      <div v-if="chief.job" :key="chief.job.id" class="thread">
        <HelperPrompt ref="thread" :helper="chief.job" @back="chief.call" />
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

/* Both stand on the same foot, and the chat keeps its place and its words under the thread. */
.prompt[data-holder="thread"] .chat,
.prompt[data-holder="chat"] .thread {
  @apply absolute inset-x-0 bottom-0;
}

/* Until its words are read the thread is there for the keys alone. */
.prompt[data-holder="thread"][data-moves="false"] .chat,
.prompt[data-holder="chat"][data-moves="false"] .thread {
  @apply opacity-0;
}
</style>
