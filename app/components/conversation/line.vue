<script lang="ts" setup>
import type { Talk } from "~/composables/conversation/talk";

const { isArriving = false, talk } = defineProps<{ isArriving?: boolean; talk: Talk }>();

const isOpen = defineModel<boolean>("open", { default: false });
</script>

<template>
  <ConversationNow
    v-model:open="isOpen"
    :agent="talk.agent.value"
    :can-open="talk.canOpen.value"
    :is-arriving="isArriving"
    :is-live="!talk.isResting.value"
    :line="talk.line.value"
    :since="talk.begunAt.value"
    :tip="talk.tip.value"
  >
    <slot>
      <ConversationBlockWork
        :conversation="talk.conversation.value"
        is-live
        :results="talk.results.value"
        :turns="talk.doing.value.turns"
      />
    </slot>
  </ConversationNow>
</template>
