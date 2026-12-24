<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PromptSent } from "~/stores/composer/prompt";

const { sent } = defineProps<{ sent: PromptSent[] }>();
</script>

<template>
  <template v-for="one in sent" :key="one.at">
    <p v-if="SlashCommand.parse(one.text)" class="command">
      <Icon class="arrow" name="chevronRight" :size="12" /><span class="words">{{ one.text }}</span>
    </p>
    <ConversationYouSent v-else class="message" :text="one.text" />
  </template>
</template>

<style scoped>
.command {
  @apply m-0 flex gap-2 ink-text-meta text-ink opacity-60;
}

.arrow {
  @apply mt-0.5 flex-none text-ink-tertiary;
}

.words {
  @apply min-w-0 wrap-anywhere;
}

.message {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}
</style>
