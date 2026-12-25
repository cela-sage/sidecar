<script lang="ts" setup>
import { Icon } from "@cela/design";
import type { TicketStep } from "~/composables/ticket";

const { steps } = defineProps<{ steps: TicketStep[] }>();

const nav = $nav();

const open = ({ slug }: TicketStep): void => {
  if (slug) nav.go({ kind: "ticket", slug });
};
</script>

<template>
  <ol class="steps">
    <li v-for="one in steps" :key="one.key" class="step" :data-state="one.state">
      <span class="node" aria-hidden="true">
        <Icon v-if="one.state === 'done'" name="check" />
        <i v-else class="dot" :class="{ 'ink-breathe': one.state === 'now' }" />
      </span>
      <button v-if="one.slug" class="subject plain-button focusable" type="button" @click="open(one)">
        {{ one.name }}
      </button>
      <span v-else class="subject">{{ one.name }}</span>
      <span v-if="one.who" class="who">{{ one.who }}</span>
    </li>
  </ol>
</template>

<style scoped>
.steps {
  @apply m-0 flex list-none flex-col gap-2.5 p-0 px-0.5 pb-1;
}

.step {
  @apply flex min-w-0 items-start gap-2.5 ink-text-body;
}

.node {
  @apply grid h-5.5 w-4 flex-none place-items-center text-ink-tertiary;
}

.dot {
  @apply size-1.5 rounded-full bg-ink-tertiary;
}

.step[data-state="now"] .dot {
  @apply bg-ink;
}

.subject {
  @apply min-w-0 text-left text-pretty text-ink-secondary;
}

button.subject:hover {
  @apply underline underline-offset-4;
}

.step[data-state="now"] .subject {
  @apply text-ink;
}

.who {
  @apply flex-none text-ink-tertiary;
}
</style>
