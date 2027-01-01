<script lang="ts" setup>
import type { Speaker } from "~/utils/channel/cast";
import type { TaskMeta } from "~/utils/workstream/look";

const { front, isAtEnd, meta, owner } = defineProps<{
  front: Speaker;
  isAtEnd: () => boolean;
  meta: TaskMeta;
  owner: Speaker;
}>();

const { pick, steps, talk } = useTicketTalk({ frontOf: () => front, metaOf: () => meta, ownerOf: () => owner });
</script>

<template>
  <div aria-label="What was said on this ticket" class="talk" role="log">
    <ConversationStream has-days :is-at-end="isAtEnd" :talk="talk" @pick="pick">
      <template #doing><TicketSteps :steps="steps" /></template>
    </ConversationStream>
  </div>
</template>

<style scoped>
.talk {
  @apply flex flex-col gap-3.5;
}
</style>
