<script lang="ts" setup>
import { Button } from "@cela/design";
import type { FirstStatus } from "~/types/chief";

const { status } = defineProps<{ status: FirstStatus }>();

const nav = $nav();
const prompt = $prompt();
const front = $frontProject();

const late = computed(() => status.leads.filter(({ state }) => state === "failed").map(({ lead }) => lead));
const names = computed(() => new Intl.ListFormat("en").format(late.value));
const next = computed(() =>
  late.value.length ? `Start ${names.value}` : `Tell ${status.leads[0]?.lead ?? "the first lead"} what comes first`,
);

const fill = (): void => {
  if (front.project) prompt.compose({ project: front.project.key, said: next.value });
};
</script>

<template>
  <ConversationBubble has-below side="theirs"
    >{{ status.project }} is set up 🎉 {{ status.summary }}</ConversationBubble
  >
  <ConversationBubble has-above has-below is-rich side="theirs">
    <p class="line">{{ late.length ? `${names} didn't start yet` : "Everyone's online, meet your leads" }}</p>
    <ul class="people" aria-label="Your leads">
      <ChiefPerson
        v-for="{ key, lead, state, title } in status.leads"
        :key="title"
        :face="faceOf({ name: lead, role: 'DL', state: state === 'failed' ? 'blocked' : 'idle' })"
        :is-openable="!!key"
        :text="state === 'failed' ? 'Not started yet' : 'Online'"
        :verb="`leads ${title}`"
        :who="lead"
        @open="key && nav.go({ kind: 'conversation', key })"
      />
    </ul>
  </ConversationBubble>
  <ConversationBubble has-above side="theirs">
    What comes first?
    <Button class="next" size="sm" variant="secondary" @click="fill">{{ next }}</Button>
  </ConversationBubble>
</template>

<style scoped>
.line {
  @apply m-0;
}

.people {
  @apply m-0 mt-1.5 -mr-2.5 mb-0.5 -ml-2.5 flex list-none flex-col overflow-hidden rounded-lg bg-surface p-0 [--ink-fill:var(--surface-raised)];
}

.next {
  @apply mt-1.5 mb-1 self-start;
}
</style>
