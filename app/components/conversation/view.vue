<script lang="ts" setup>
const sidecar = $sidecar();
const shell = $shell();
const { lead: projectLead } = $project();
const { waiting } = $notice();

const key = computed(() => sidecar.sessionKey ?? projectLead.talk);
const talk = useTalk({ key });
const talker = useTalker(() => key.value);

const scroller = useTemplateRef<HTMLElement>("scroller");
const column = useTemplateRef<HTMLElement>("column");
const top = useTemplateRef<HTMLElement>("top");
useOlderPages({ live: talk.live, scroller, top });
const { isAtEnd } = useChatColumn({ column, keyOf: () => key.value, scroller });

const isLeads = computed(() => key.value === projectLead.talk);
// It stands over the first turn, so it waits until that turn is read.
const first = computed(() => {
  if (!isLeads.value || talk.live.hasOlder.value) return undefined;
  return talk.live.isReplayed.value || projectLead.isBegun(key.value) ? projectLead.firstStatus : undefined;
});
const asked = computed(() => (isLeads.value ? waiting.asked : undefined));
const isEmpty = computed(
  () =>
    !first.value &&
    !talk.blocks.value.length &&
    !talk.pending.value.length &&
    (projectLead.isUnsaid(key.value) || talk.live.isReplayed.value),
);
watch(key, waiting.close);

watch(
  key,
  (now) => {
    if (!projectLead.isUnsaid(now)) void shell.load(now);
  },
  { immediate: true },
);
</script>

<template>
  <section class="conversation" data-region="conversation" :style="{ '--ink-who': talker.color }">
    <ChiefWaiting v-if="isLeads" />
    <div ref="scroller" class="scroll">
      <div ref="column" class="column">
        <div ref="top" />
        <p v-if="isEmpty" class="empty">Say hi to {{ talker.name }}</p>
        <ProjectLeadWelcome v-if="first" :status="first" />
        <ConversationStream has-times :is-at-end="isAtEnd" :talk="talk" />
      </div>
    </div>
    <ConversationPrompt :asked="asked" :talk="talk" />
  </section>
</template>

<style scoped>
.conversation {
  @apply @container/conversation flex h-full min-h-0 flex-col;
}

/* Reversed, so the browser keeps the newest turn in view as the stream grows and leaves a reader scrolled up alone. */
.scroll {
  @apply flex min-h-0 flex-1 flex-col-reverse overflow-x-clip overflow-y-auto;
}

.column {
  @apply mx-auto box-border flex w-full max-w-220 min-w-0 flex-col gap-3.5 px-5 pt-6 pb-4;
}

.empty {
  @apply m-0 py-6 text-center ink-text-small text-ink-tertiary;
}
</style>
