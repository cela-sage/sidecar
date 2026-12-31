<script lang="ts" setup>
import type { PostItem } from "~/utils/channel/post";

const { item } = defineProps<{ item: PostItem }>();

const channel = $channel();
const isSending = ref(false);
const isOnlyWritten = computed(() => !item.answers.length && channel.thread !== item.thread.root);

const pick = async (label: string): Promise<void> => {
  const reply = item.answers.find((one) => one.label === label)?.reply;
  if (!reply || isSending.value) return;
  isSending.value = true;
  await channel.answer({ post: item.id, reply, thread: item.thread.root });
  isSending.value = false;
};
</script>

<template>
  <div class="answers">
    <QuestionAnswers
      :by="item.speaker.name"
      :is-answering="isSending"
      :options="item.answers"
      :question="item.text"
      :write="isOnlyWritten ? 'Reply' : undefined"
      @pick="pick"
      @write="channel.openThread(item.thread.root)"
    />
  </div>
</template>

<style scoped>
.answers {
  @apply max-w-140 pb-1.5;
}
</style>
