<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { PromptSent } from "~/stores/composer/delivery";
import type { Cast } from "~/utils/channel/cast";

const { cast, conversation, isArriving, sent } = defineProps<{
  cast: Cast;
  conversation: string;
  isArriving: (one: PromptSent) => boolean;
  sent: PromptSent[];
}>();

const shown = computed(() =>
  sent
    .map((one) => ({ at: one.at, isNew: isArriving(one), ...AttachedFiles.mediaOf(QuoteReactions.without(one.text)) }))
    .filter(({ pages, paths, text }) => text.trim() || paths.length || pages.length),
);
</script>

<template>
  <template v-for="one in shown" :key="one.at">
    <p v-if="SlashCommand.parse(one.text)" class="command">
      <Icon class="arrow" name="chevronRight" :size="12" />
      <span class="words">{{ one.text }}</span>
    </p>
    <ConversationYouSent
      v-else-if="one.text"
      :at="one.at"
      :cast="cast"
      :conversation="conversation"
      :has-below="!!one.paths.length || !!one.pages.length"
      :is-arriving="one.isNew"
      :text="one.text"
    />
    <ConversationYouFiles
      v-if="one.paths.length || one.pages.length"
      :at="one.at"
      class="files"
      :data-follows="!!one.text"
      :has-above="!!one.text"
      :conversation="conversation"
      :pages="one.pages"
      :paths="one.paths"
      tick="sent"
    />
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

.files[data-follows="true"] {
  @apply -mt-2.75;
}
</style>
