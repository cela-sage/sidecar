<script lang="ts" setup>
const { conversation } = defineProps<{ conversation: string }>();

const chief = $chief();
const key = computed(() => conversation);
const talk = useTalk({ key, since: () => chief.since });
const hasWords = computed(() => !!talk.blocks.value.length || !!talk.pending.value.length || talk.isTyping.value);
</script>

<template>
  <div v-if="hasWords" class="said" aria-live="polite" data-region="chief-said">
    <div class="log"><ConversationStream :talk="talk" /></div>
  </div>
</template>

<style scoped>
/* Reversed for the same reason as the chat: the newest words stay in view as they come. */
.said {
  @apply @container/conversation flex max-h-85 scrollbar-none flex-col-reverse overflow-y-auto [--surface-raised:var(--surface)];
  mask: linear-gradient(transparent, #000 --spacing(4.5));
}

.log {
  @apply flex flex-col gap-3.5 px-2 pt-4.5 pb-2;
}
</style>
