<script lang="ts" setup>
import { Button } from "@cela/design";
import type { FirstStatus } from "~/types/chief";

const { status } = defineProps<{ status: FirstStatus }>();

const prompt = $prompt();
const front = $frontProject();

const late = computed(() => status.leads.filter(({ state }) => state === "failed").map(({ lead }) => lead));
const names = computed(() => new Intl.ListFormat("en").format(late.value));

const wake = (): void => {
  if (front.project) prompt.compose({ project: front.project.key, said: `Start ${names.value}` });
};
</script>

<!-- It goes on from the last words of onboarding, which was this same chat with everyone on stage. -->
<template>
  <ConversationBubble data-past="true" side="theirs">last thing. i'd call it {{ status.project }}</ConversationBubble>
  <ConversationBubble data-past="true" side="mine">{{ status.project }} it is</ConversationBubble>
  <ConversationBubble has-below side="theirs">we're live 🎉</ConversationBubble>
  <ConversationBubble v-if="late.length" has-above has-below side="theirs">
    {{ names }} didn't wake up yet
    <Button class="wake" size="sm" @click="wake">Start {{ names }}</Button>
  </ConversationBubble>
  <ConversationBubble v-else has-above has-below side="theirs">everyone's getting started rn</ConversationBubble>
  <ConversationBubble has-above side="theirs">
    tell me what comes first, i'll ping you when it matters
  </ConversationBubble>
</template>

<style scoped>
.wake {
  @apply mt-1.5 mb-1 self-start;
}
</style>
