<script lang="ts" setup>
import { Agent, AgentAvatar, Bubble, Icon } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { TicketStep } from "~/composables/ticket";
import type { Speaker } from "~/utils/channel/cast";

const { isLive, line, owner, steps } = defineProps<{
  isLive: boolean;
  line: string;
  owner: Speaker;
  steps: TicketStep[];
}>();

const nav = $nav();
const isOpen = ref(false);
const face = computed(() => ({ ...agentOf(owner), ...(isLive ? { state: "working" as const } : {}) }));
const isAsleep = computed(() => !isLive && owner.presence !== "online");

const open = ({ slug }: TicketStep): void => {
  if (slug) nav.go({ kind: "ticket", slug });
};
</script>

<template>
  <Bubble class="now" :color="Agent.colorOf(face)" side="theirs" :wide="isOpen">
    <button
      class="line plain-button focusable"
      :aria-expanded="steps.length ? isOpen : undefined"
      :disabled="!steps.length"
      type="button"
      @click="isOpen = !isOpen"
    >
      <AgentAvatar :asleep="isAsleep" :size="24" v-bind="face" />
      <span class="words" :class="{ 'ink-breathe': isLive }" role="status">{{ line }}</span>
      <Icon v-if="steps.length" class="chevron" name="chevronDown" />
    </button>
    <ol v-if="isOpen" class="steps">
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
  </Bubble>
</template>

<style scoped>
.now {
  @apply px-2 py-0;
}

.line {
  @apply flex h-10.5 max-w-full min-w-0 items-center gap-2.5 border-0 bg-transparent px-1.5 text-left text-inherit;
}

.words {
  @apply min-w-0 truncate text-ink-secondary;
}

.chevron {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}

.steps {
  @apply m-0 mt-1 flex w-full list-none flex-col gap-2.5 px-2 pb-3.5;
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
