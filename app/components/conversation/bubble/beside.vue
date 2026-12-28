<script lang="ts" setup>
import type { ReactionItem } from "@cela/design";
import type { ChatBubble } from "~/composables/conversation/bubble/spots";

const { copies, reactions, said } = defineProps<{ copies?: string; reactions: ReactionItem[]; said: ChatBubble }>();

const spots = useChatSpots();
</script>

<template>
  <ConversationTools
    :can-react="!!spots"
    :can-reply="!!spots"
    :reactions="reactions"
    @react="spots?.react(said, $event)"
    @reply="spots?.reply(said)"
  >
    <ConversationBlockCopy v-if="copies" :text="copies" />
  </ConversationTools>
</template>
