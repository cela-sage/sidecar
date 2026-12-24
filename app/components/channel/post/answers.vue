<script lang="ts" setup>
import type { PostItem } from "~/utils/channel/post";

const { item } = defineProps<{ item: PostItem }>();

const channel = $channel();
const isSending = ref(false);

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
      :is-answering="isSending"
      :options="item.answers"
      :question="item.text"
      :write="channel.thread === item.thread.root ? undefined : 'Reply'"
      @pick="pick"
      @write="channel.openThread(item.thread.root)"
    />
  </div>
</template>

<style scoped>
.answers {
  @apply flex flex-col items-start pb-1.5;
}
</style>
