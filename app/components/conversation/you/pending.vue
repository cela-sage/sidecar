<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PromptSent } from "~/stores/composer/delivery";

const { isArriving, sent } = defineProps<{ isArriving: (one: PromptSent) => boolean; sent: PromptSent[] }>();

// A reaction on its way already shows on its bubble, so a message that is only one draws nothing.
const shown = computed(() =>
  sent
    .map((one) => ({ ...one, isNew: isArriving(one), text: QuoteReactions.without(one.text) }))
    .filter(({ text }) => text.trim()),
);
</script>

<template>
  <template v-for="one in shown" :key="one.at">
    <p v-if="SlashCommand.parse(one.text)" class="command">
      <Icon class="arrow" name="chevronRight" :size="12" />
      <span class="words">{{ one.text }}</span>
    </p>
    <ConversationYouSent v-else :is-arriving="one.isNew" :text="one.text" />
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
</style>
